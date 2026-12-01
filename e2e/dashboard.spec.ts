import { api, expect, resetDatabase, test, unique } from "./fixtures";

// Every test starts from the sample data, so they can run in parallel.
test.describe.configure({ mode: "parallel" });
test.beforeEach(() => resetDatabase());

type Dash = {
  won_this_month_cents: number;
  won_12m_cents: number;
  won_12m_count: number;
  lost_12m_count: number;
  win_rate: number;
  won_this_month_count: number;
  lost_this_month_count: number;
  open: { value_cents: number; expected_cents: number };
  months: { won_cents: number; won_count: number; lost_count: number }[];
  funnel: { stage: string; count: number; value_cents: number }[];
};
type Deal = { id: number; name: string; value_cents: number; stage: string; close_date: string };

const usd = (cents: number) => `US$${Math.round(cents / 100).toLocaleString("en-US")}`;

test("figures match values worked out from the API", async ({ page }) => {
  // Work out the figures from the deals themselves, not from /dashboard.
  const deals: Deal[] = [];
  for (let p = 1; ; p++) {
    const res = await api<{ items: Deal[]; total: number }>("GET", `/deals?page_size=100&page=${p}`);
    deals.push(...res.items);
    if (deals.length >= res.total) break;
  }
  const now = new Date();
  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const start = ym(new Date(now.getFullYear(), now.getMonth() - 11, 1));
  const inWindow = (d: Deal) => d.close_date.slice(0, 7) >= start;
  const won = deals.filter((d) => d.stage === "won" && inWindow(d));
  const lost = deals.filter((d) => d.stage === "lost" && inWindow(d));
  const wonCents = won.reduce((s, d) => s + d.value_cents, 0);
  const thisMonth = won.filter((d) => d.close_date.startsWith(ym(now))).reduce((s, d) => s + d.value_cents, 0);
  const open = deals.filter((d) => !["won", "lost"].includes(d.stage));
  const openValue = open.reduce((s, d) => s + d.value_cents, 0);

  await page.goto("/");
  await expect(page.getByTestId("tile-won-12m-value")).toHaveText(usd(wonCents));
  await expect(page.getByTestId("tile-won-12m")).toContainText(`${won.length} deals won`);
  await expect(page.getByTestId("tile-won-month-value")).toHaveText(usd(thisMonth));
  await expect(page.getByTestId("tile-win-rate-value")).toHaveText(`${Math.round((won.length / (won.length + lost.length)) * 100)}%`);
  await expect(page.getByTestId("tile-win-rate")).toContainText(`${won.length} won, ${lost.length} lost`);
  await expect(page.getByTestId("tile-expected")).toContainText(`of ${usd(openValue)} open`);

  const dash = await api<Dash>("GET", "/dashboard");
  expect(dash.won_12m_cents).toBe(wonCents);
  expect(dash.open.value_cents).toBe(openValue);
  await expect(page.getByTestId("won-this-month-count")).toHaveText(String(dash.won_this_month_count));
  await expect(page.getByTestId("lost-this-month-count")).toHaveText(String(dash.lost_this_month_count));
  await expect(page.getByTestId("funnel-new")).toContainText(`${dash.funnel[0].count} deals`);
});

test("charts and the funnel render", async ({ page }) => {
  await page.goto("/");
  const line = page.getByTestId("revenue-chart");
  await expect(line.locator(".recharts-area-curve")).toBeVisible();
  await expect(line.locator(".recharts-cartesian-axis-tick-value")).not.toHaveCount(0);
  await expect(page.getByTestId("won-lost-chart").locator(".recharts-bar-rectangle").first()).toBeVisible();
  for (const stage of ["new", "qualified", "proposal", "negotiation", "won"]) {
    await expect(page.getByTestId(`funnel-${stage}`)).toBeVisible();
  }
  // Values on hover.
  const box = (await line.boundingBox())!;
  await page.mouse.move(box.x + box.width - 20, box.y + box.height / 2);
  await expect(line.getByText(/won$/)).toBeVisible();
});

test("winning a deal and adding a follow-up update the dashboard", async ({ page }) => {
  const org = await api<{ id: number }>("POST", "/organizations", { name: unique("Dash Org") });
  const name = unique("Dashboard deal");
  const deal = await api<Deal>("POST", "/deals", { name, organization_id: org.id, value_cents: 1_234_500, close_date: "2031-01-01", stage: "negotiation" });
  const before = await api<Dash>("GET", "/dashboard");

  await page.goto("/");
  await expect(page.getByTestId("tile-won-month-value")).toHaveText(usd(before.won_this_month_cents));

  // Win it on the board, then come back.
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("radio", { name: "Won" }).click();
  await expect(page.getByText(`${name} moved to Won. Probability set to 100%.`)).toBeVisible();
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByLabel("Description").fill("Send the onboarding pack");
  const d = new Date();
  d.setDate(d.getDate() + 2);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  await dialog.getByLabel("Follow-up date").fill(iso);
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Activity logged")).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByTestId("tile-won-month-value")).toHaveText(usd(before.won_this_month_cents + 1_234_500));
  await expect(page.getByTestId("tile-won-12m")).toContainText(`${before.won_12m_count + 1} deals won`);
  await expect(page.getByText("7 due this week")).toBeVisible();
  await expect(page.getByTestId("follow-up").filter({ hasText: "Send the onboarding pack" })).toBeVisible();
  const recent = page.getByTestId("recent-activity");
  await expect(recent.filter({ hasText: "Moved from Negotiation to Won" }).filter({ hasText: name })).toBeVisible();
});

test("marking a follow-up done from the dashboard removes it", async ({ page }) => {
  await page.goto("/");
  const first = page.getByTestId("follow-up").first();
  const text = await first.locator("div.truncate.font-medium").innerText();
  await first.getByRole("checkbox").check();
  await expect(page.getByText("Follow-up marked done")).toBeVisible();
  await expect(page.getByText("3 overdue")).toBeVisible();
  await expect(page.getByTestId("follow-up").filter({ hasText: text })).toHaveCount(0);
});

test("View all opens every activity, newest first", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "View all" }).click();
  await expect(page).toHaveURL("/activities");
  await expect(page.getByRole("heading", { name: "All activity" })).toBeVisible();
  await expect(page.getByText(/Showing\s+1\s+to\s+25\s+of\s+150/)).toBeVisible();
  await expect(page.getByTestId("timeline-entry")).toHaveCount(25);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText(/Showing\s+26\s+to\s+50\s+of\s+150/)).toBeVisible();
});

test("orphaned follow-ups still show, marked no longer linked", async ({ page }) => {
  const contact = await api<{ id: number }>("POST", "/contacts", { first_name: "Short", last_name: unique("Lived") });
  await api("POST", "/activities", { type: "call", description: "Orphan follow-up", contact_id: contact.id, follow_up_date: "2020-01-01" });
  await api("DELETE", `/contacts/${contact.id}`);
  await page.goto("/");
  const row = page.getByTestId("follow-up").filter({ hasText: "Orphan follow-up" });
  await expect(row).toContainText("No longer linked");
});
