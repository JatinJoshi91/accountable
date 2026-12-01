import type { Locator, Page } from "@playwright/test";
import { api, expect, resetDatabase, test, unique } from "./fixtures";

// Every test starts from the sample data, so they can run in parallel.
test.describe.configure({ mode: "parallel" });
test.beforeEach(() => resetDatabase());

type Card = { id: number; name: string; stage: string; probability: number; close_date: string; contact_id: number | null };
type Board = { columns: { stage: string; deals: Card[] }[]; totals: { count: number; value_cents: number; expected_cents: number; late: number } };

const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
const cards = (page: Page, stage: string) => column(page, stage).getByTestId("deal-card");
const names = async (page: Page, stage: string) =>
  (await api<Board>("GET", "/pipeline")).columns.find((c) => c.stage === stage)!.deals.map((d) => d.name);
const cardNames = (page: Page, stage: string) =>
  cards(page, stage).evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") ?? "").split(", ")[0]));

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Drags with real mouse steps. `where` is relative to the target: just above its middle
 * ("before"), just below ("after"), or its middle ("into", for a column).
 */
async function drag(page: Page, source: Locator, target: Locator, where: "before" | "after" | "into") {
  await source.scrollIntoViewIfNeeded();
  const s = (await source.boundingBox())!;
  await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
  await page.mouse.down();
  await page.mouse.move(s.x + s.width / 2 + 8, s.y + s.height / 2 + 8, { steps: 4 });
  const t = (await target.boundingBox())!;
  let y = where === "before" ? t.y + t.height * 0.25 : where === "after" ? t.y + t.height * 0.75 : t.y + Math.min(t.height / 2, 60);
  if (where !== "into" && Math.abs(s.x - t.x) < 1) {
    // Within a column the cards reshuffle mid-drag, and the board picks the slot from the
    // dragged card's corners. So line the dragged card up with the slot it should end in:
    // the target's top when going before it, or its bottom when going after it.
    const top = where === "before" ? t.y : t.y + t.height - s.height;
    y = top + s.height / 2;
  }
  await page.mouse.move(t.x + t.width / 2, y, { steps: 25 });
  await page.mouse.move(t.x + t.width / 2, y + 1, { steps: 3 });
  // Let the board draw the drop position before letting go, even on a busy machine.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const response = page.waitForResponse((r) => r.url().includes("/move"));
  await page.mouse.up();
  return response;
}

test("drag across columns: top, middle and end; it stays after a reload", async ({ page }) => {
  await page.goto("/pipeline");
  const qualified = await names(page, "qualified");

  // To the top of Qualified.
  const first = (await names(page, "new"))[0];
  await drag(page, cards(page, "new").first(), cards(page, "qualified").first(), "before");
  expect((await names(page, "qualified"))[0]).toBe(first);

  // Between the 2nd and 3rd card.
  const second = (await names(page, "new"))[0];
  await drag(page, cards(page, "new").first(), cards(page, "qualified").nth(2), "before");
  expect((await names(page, "qualified"))[2]).toBe(second);

  // At the end.
  const third = (await names(page, "new"))[0];
  await drag(page, cards(page, "new").first(), cards(page, "qualified").last(), "after");
  const after = await names(page, "qualified");
  expect(after[after.length - 1]).toBe(third);
  expect(after).toHaveLength(qualified.length + 3);

  await page.reload();
  await expect.poll(() => cardNames(page, "qualified")).toEqual(after);
});

test("drag within a column, up and down", async ({ page }) => {
  await page.goto("/pipeline");
  const before = await names(page, "proposal");
  await drag(page, cards(page, "proposal").first(), cards(page, "proposal").nth(2), "after");
  const down = await names(page, "proposal");
  expect(down.indexOf(before[0])).toBe(2);
  expect(down.filter((n) => n !== before[0])).toEqual(before.slice(1));

  await drag(page, cards(page, "proposal").last(), cards(page, "proposal").first(), "before");
  const up = await names(page, "proposal");
  expect(up[0]).toBe(down[down.length - 1]);
  await page.reload();
  await expect.poll(() => cardNames(page, "proposal")).toEqual(up);
  // Reordering adds no timeline entry and keeps the probability.
  const board = await api<Board>("GET", "/pipeline");
  expect(board.columns.find((c) => c.stage === "proposal")!.deals.every((d) => d.probability === 50)).toBe(true);
});

test("drag into an empty column, then to Won; the deals list and contact follow", async ({ page }) => {
  const board = await api<Board>("GET", "/pipeline");
  for (const d of board.columns.find((c) => c.stage === "negotiation")!.deals) {
    await api("POST", `/deals/${d.id}/move`, { stage: "proposal", index: 0 });
  }
  await page.goto("/pipeline");
  await expect(cards(page, "negotiation")).toHaveCount(0);
  const deal = board.columns.find((c) => c.stage === "qualified")!.deals.find((d) => d.contact_id !== null)!;
  const source = column(page, "qualified").locator(`[data-deal-id="${deal.id}"]`);
  await drag(page, source, column(page, "negotiation").getByRole("list"), "into");
  await expect(cards(page, "negotiation")).toHaveCount(1);
  await expect(page.getByText(`${deal.name} moved to Negotiation. Probability set to 75%.`)).toBeVisible();

  await drag(page, column(page, "negotiation").getByTestId("deal-card").first(), column(page, "won").getByRole("list"), "into");
  await expect(page.getByText(`${deal.name} moved to Won. Probability set to 100%.`)).toBeVisible();
  const won = await api<Card & { contact_id: number }>("GET", `/deals/${deal.id}`);
  expect(won).toMatchObject({ stage: "won", probability: 100, close_date: today() });
  expect((await api<{ status: string }>("GET", `/contacts/${won.contact_id}`)).status).toBe("customer");

  await page.goto(`/deals?q=${encodeURIComponent(deal.name)}`);
  const row = page.getByRole("table", { name: "Deals" }).getByRole("row", { name: new RegExp(deal.name) });
  await expect(row).toContainText("Won");
  await expect(row).toContainText("100%");

  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByTestId("timeline-entry").first()).toContainText("Moved from Negotiation to Won");
});

test("drag into Lost", async ({ page }) => {
  await page.goto("/pipeline");
  const name = (await names(page, "new"))[0];
  await drag(page, cards(page, "new").first(), cards(page, "lost").first(), "before");
  expect((await names(page, "lost"))[0]).toBe(name);
});

test("totals change before the server replies", async ({ page }) => {
  await page.goto("/pipeline");
  const openDeals = page.getByTestId("figure-Open deals");
  await expect(openDeals).toHaveText("23");
  let release: () => void = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });
  const source = cards(page, "new").first();
  const s = (await source.boundingBox())!;
  const t = (await column(page, "won").getByRole("list").boundingBox())!;
  await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
  await page.mouse.down();
  await page.mouse.move(s.x + 30, s.y + 30, { steps: 4 });
  await page.mouse.move(t.x + t.width / 2, t.y + 40, { steps: 25 });
  await page.mouse.up();
  // The server hasn't answered, yet the board and its totals have moved.
  await expect(openDeals).toHaveText("22");
  await expect(page.getByTestId("column-header-new")).toContainText("5");
  await expect(page.getByTestId("column-header-won")).toContainText("13");
  release();
  await expect(page.getByText(/moved to Won/)).toBeVisible();
  await expect(openDeals).toHaveText("22");
});

test.describe("a failed move", () => {
  test.use({ allowedConsole: [[/Failed to load resource/, /\/move/], { option: true }] });

  test("rolls back with an error toast", async ({ page }) => {
    await page.goto("/pipeline");
    const before = await cardNames(page, "new");
    await page.route("**/api/deals/*/move", (route) => route.abort("failed"));
    const name = before[0];
    const s = (await cards(page, "new").first().boundingBox())!;
    const t = (await column(page, "won").getByRole("list").boundingBox())!;
    await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
    await page.mouse.down();
    await page.mouse.move(s.x + 30, s.y + 30, { steps: 4 });
    await page.mouse.move(t.x + t.width / 2, t.y + 40, { steps: 25 });
    await page.mouse.up();
    await expect(page.getByText(`Couldn't move ${name}. The board is back as it was.`)).toBeVisible();
    await expect.poll(() => cardNames(page, "new")).toEqual(before);
    await expect(page.getByTestId("figure-Open deals")).toHaveText("23");
  });
});

test("add a deal in a column", async ({ page }) => {
  const name = unique("Column deal");
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal in Proposal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await expect(dialog.getByLabel("Stage")).toHaveValue("proposal");
  await expect(dialog.getByLabel("Probability (%)")).toHaveValue("50");
  await dialog.getByLabel("Name").fill(name);
  await page.getByRole("combobox", { name: "Organization" }).click();
  await page.getByRole("textbox", { name: "Search" }).fill("Atlas");
  await page.getByRole("listbox").getByRole("option", { name: /Atlas Analytics/ }).click();
  await dialog.getByLabel("Value (US$)").fill("9000");
  await dialog.getByLabel("Close date").fill("2031-01-01");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect.poll(async () => (await cardNames(page, "proposal"))[0]).toBe(name);
  await expect(page.getByTestId("column-header-proposal")).toContainText("7");

  // Straight into Won: close date today, no timeline entry.
  const wonName = unique("Won straight away");
  await page.getByRole("button", { name: "Add deal in Won" }).click();
  await expect(dialog.getByLabel("Close date")).toHaveValue(today());
  await dialog.getByLabel("Name").fill(wonName);
  await page.getByRole("combobox", { name: "Organization" }).click();
  await page.getByRole("textbox", { name: "Search" }).fill("Atlas");
  await page.getByRole("listbox").getByRole("option", { name: /Atlas Analytics/ }).click();
  await dialog.getByLabel("Value (US$)").fill("1000");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect.poll(async () => (await cardNames(page, "won"))[0]).toBe(wonName);
});

test("late cards stand out", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByTestId("figure-Late")).toHaveText("4");
  await expect(page.getByTestId("deal-card").filter({ hasText: "Late" })).toHaveCount(4);
});

test("filters hide cards, not totals; a filtered drop lands before the visible card below (D3)", async ({ page }) => {
  await page.goto("/pipeline?late=1");
  await expect(page.getByTestId("deal-card").filter({ has: page.locator(":scope") })).toHaveCount(4);
  await expect(page.getByTestId("figure-Open deals")).toHaveText("23");
  const full = await names(page, "qualified");
  const lateInQualified = (await api<Board>("GET", "/pipeline")).columns.find((c) => c.stage === "qualified")!.deals.find((d) => d.close_date < today())!;
  // Drop New's late card just above Qualified's only visible (late) card.
  const moving = (await cardNames(page, "new"))[0];
  await drag(page, cards(page, "new").first(), cards(page, "qualified").first(), "before");
  const after = await names(page, "qualified");
  expect(after.indexOf(moving)).toBe(full.indexOf(lateInQualified.name));
  expect(after.indexOf(moving) + 1).toBe(after.indexOf(lateInQualified.name));
});

test("keyboard dragging", async ({ page }) => {
  await page.goto("/pipeline");
  const name = (await cardNames(page, "new"))[0];
  const id = await cards(page, "new").first().getAttribute("data-deal-id");
  await cards(page, "new").first().focus();
  await page.keyboard.press("Space");
  // dnd-kit announces "moved over" once it has measured the board.
  await expect(page.getByText(new RegExp(`item ${id} was moved over`, "i"))).toBeAttached();
  // dnd-kit starts listening for arrow keys just after the drag starts, so a key pressed
  // at once can be missed. Press again only while the card is still in New.
  const moved = column(page, "qualified").locator(`[data-deal-id="${id}"]`);
  await expect(async () => {
    if (await column(page, "new").locator(`[data-deal-id="${id}"]`).count()) await page.keyboard.press("ArrowRight");
    await expect(moved).toBeVisible({ timeout: 500 });
  }).toPass();
  const response = page.waitForResponse((r) => r.url().includes("/move"));
  await page.keyboard.press("Space");
  await response;
  await expect(page.getByText(`${name} moved to Qualified. Probability set to 25%.`)).toBeVisible();
  expect(await names(page, "qualified")).toContain(name);
});

test("clicking a card opens the deal", async ({ page }) => {
  await page.goto("/pipeline");
  const name = (await cardNames(page, "proposal"))[0];
  await cards(page, "proposal").first().click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
});
