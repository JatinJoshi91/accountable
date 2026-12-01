import { api, expect, resetDatabase, test, unique } from "./fixtures";

test.beforeAll(() => resetDatabase());

type Rec = { id: number; name: string };

async function makeFamily() {
  const org = await api<Rec>("POST", "/organizations", { name: unique("Timeline Co") });
  const contact = await api<Rec>("POST", "/contacts", { first_name: "Tess", last_name: unique("Line"), organization_id: org.id });
  const deal = await api<Rec>("POST", "/deals", {
    name: unique("Timeline deal"), organization_id: org.id, contact_id: contact.id, value_cents: 1_000_000, close_date: "2031-03-01", stage: "proposal",
  });
  return { org, contact, deal };
}

const entries = (page: import("@playwright/test").Page) => page.getByTestId("timeline-entry");

async function logActivity(page: import("@playwright/test").Page, type: "Note" | "Call" | "Email", text: string, followUp?: string) {
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByRole("radio", { name: type }).click();
  await dialog.getByLabel("Description").fill(text);
  if (followUp) await dialog.getByLabel("Follow-up date").fill(followUp);
  // Let an earlier "Activity logged" toast go, so the check below sees this one.
  await expect(page.getByText("Activity logged")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Activity logged")).toBeVisible();
}

test("log on a contact and a deal; newest first on contact, deal and organization", async ({ page }) => {
  const { org, contact, deal } = await makeFamily();
  await page.goto(`/contacts/${contact.id}`);
  await logActivity(page, "Note", "First, a note");
  await expect(entries(page).first()).toContainText("First, a note");

  await page.goto(`/deals/${deal.id}`);
  await logActivity(page, "Call", "Second, a call on the deal");
  await logActivity(page, "Email", "Third, an email on the deal");
  await expect(entries(page).nth(0)).toContainText("Third, an email on the deal");
  await expect(entries(page).nth(1)).toContainText("Second, a call on the deal");
  await expect(entries(page).nth(0)).toContainText("Email");

  // The deal's activities are on its main contact's timeline too, newest first.
  await page.goto(`/contacts/${contact.id}`);
  await expect(entries(page)).toHaveCount(3);
  await expect(entries(page).nth(0)).toContainText("Third, an email on the deal");
  await expect(entries(page).nth(2)).toContainText("First, a note");

  // And all three on the organization's.
  await page.goto(`/organizations/${org.id}`);
  await expect(entries(page)).toHaveCount(3);
  await expect(entries(page).nth(0)).toContainText("Third, an email on the deal");
});

test("stage change from the selector adds an entry and a toast", async ({ page }) => {
  const { contact, deal } = await makeFamily();
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("radio", { name: "Negotiation" }).click();
  await expect(page.getByText(`${deal.name} moved to Negotiation. Probability set to 75%.`)).toBeVisible();
  await expect(entries(page).first()).toContainText("Moved from Proposal to Negotiation");
  await expect(page.getByText("75% · expected US$7,500")).toBeVisible();
  await page.goto(`/contacts/${contact.id}`);
  await expect(entries(page).first()).toContainText("Moved from Proposal to Negotiation");
});

test("stage change from the deal form adds an entry", async ({ page }) => {
  const { deal } = await makeFamily();
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  await dialog.getByLabel("Stage").selectOption("lost");
  await expect(dialog.getByLabel("Probability (%)")).toHaveValue("0");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(entries(page).first()).toContainText("Moved from Proposal to Lost");
});

test("follow-up: mark done, edit and delete", async ({ page }) => {
  const { contact } = await makeFamily();
  await page.goto(`/contacts/${contact.id}`);
  await logActivity(page, "Call", "Call back about pricing", "2020-01-02");
  const entry = entries(page).first();
  await expect(entry.getByText(/Overdue/)).toBeVisible();
  await entry.getByRole("checkbox", { name: "Mark done" }).check();
  await expect(page.getByText("Follow-up marked done")).toBeVisible();
  await expect(entry.getByText(/Overdue/)).toHaveCount(0);

  await entry.getByRole("button", { name: "Actions for activity" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit activity" });
  await expect(dialog.getByRole("radio", { name: "Call" })).toHaveAttribute("aria-checked", "true");
  await dialog.getByLabel("Description").fill("Called back about pricing");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(entries(page).first()).toContainText("Called back about pricing");

  await entries(page).first().getByRole("button", { name: "Actions for activity" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: "Delete this activity?" }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Nothing has happened here yet.")).toBeVisible();
});

test("an activity needs a description", async ({ page }) => {
  const { contact } = await makeFamily();
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Log activity" })).toBeDisabled();
});
