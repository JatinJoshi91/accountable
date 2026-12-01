import { api, expect, pick, resetDatabase, rowAction, table, test, unique } from "./fixtures";

test.beforeAll(() => resetDatabase());

test("add with a new organization inline, find, edit, keep after a reload", async ({ page }) => {
  const last = unique("Zeta");
  const orgName = unique("Inline Org");
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await dialog.getByLabel("First name").fill("Quinn");
  await dialog.getByLabel("Last name").fill(last);
  await dialog.getByLabel("Email").fill("quinn@inline.example");
  await dialog.getByLabel("Status").selectOption("qualified");

  await page.getByRole("combobox", { name: "Organization" }).click();
  await page.getByRole("textbox", { name: "Search" }).fill(orgName);
  await page.getByRole("option", { name: /Add new organization/ }).click();
  const orgDialog = page.getByRole("dialog", { name: "Add organization" });
  await expect(orgDialog.getByLabel("Name")).toHaveValue(orgName);
  await orgDialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("combobox", { name: "Organization" })).toHaveText(orgName);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Contact saved")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search contacts" }).fill(last);
  const row = table(page, "Contacts").getByRole("row").nth(1);
  await expect(row).toContainText(`Quinn ${last}`);
  await expect(row).toContainText(orgName);
  await expect(row).toContainText("Qualified");

  // Found by organization name too.
  await page.getByRole("searchbox", { name: "Search contacts" }).fill(orgName);
  await expect(table(page, "Contacts").getByRole("row")).toHaveCount(2);

  await rowAction(page, `Quinn ${last}`, "Edit");
  const edit = page.getByRole("dialog", { name: "Edit contact" });
  await edit.getByLabel("Job title").fill("Buyer");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(table(page, "Contacts").getByRole("cell", { name: "Buyer" })).toBeVisible();
  await page.reload();
  await expect(table(page, "Contacts").getByRole("cell", { name: "Buyer" })).toBeVisible();
});

test("status filter survives reload and back", async ({ page }) => {
  await page.goto("/contacts");
  await expect(table(page, "Contacts").getByRole("row")).toHaveCount(26);
  await page.getByRole("button", { name: "Customers" }).click();
  await expect(page).toHaveURL(/status=customer/);
  await expect(page.getByText(/Showing\s+1\s+to\s+20\s+of\s+20/)).toBeVisible();
  const statuses = await table(page, "Contacts").getByRole("row").locator("td:nth-child(6)").allInnerTexts();
  expect(new Set(statuses)).toEqual(new Set(["Customer"]));

  await page.getByRole("button", { name: "Leads" }).click();
  await expect(page.getByText(/of\s+25$/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Leads" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/of\s+25$/)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("button", { name: "Customers" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/of\s+20$/)).toBeVisible();
});

test("sort by email both ways", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Email" }).click();
  await expect(page).toHaveURL(/sort=email&order=asc/);
  const asc = await table(page, "Contacts").getByRole("row").locator("td:nth-child(4)").allInnerTexts();
  expect(asc).toEqual([...asc].sort((a, b) => a.localeCompare(b)));
  await page.getByRole("button", { name: "Email" }).click();
  await expect(page).toHaveURL(/order=desc/);
});

test("delete keeps deals and activities", async ({ page }) => {
  const last = unique("Gone");
  const contact = await api<{ id: number; name: string }>("POST", "/contacts", { first_name: "Temp", last_name: last });
  const org = await api<{ id: number }>("POST", "/organizations", { name: unique("Org") });
  const deal = await api<{ id: number }>("POST", "/deals", {
    name: unique("Deal"), organization_id: org.id, contact_id: contact.id, value_cents: 100, close_date: "2030-01-01",
  });
  const activity = await api<{ id: number }>("POST", "/activities", { type: "call", description: "Called", deal_id: deal.id });

  await page.goto(`/contacts?q=${encodeURIComponent(last)}`);
  await rowAction(page, contact.name, "Delete");
  const dialog = page.getByRole("dialog", { name: `Delete ${contact.name}?` });
  await expect(dialog).toContainText(`${contact.name} is the main contact on 1 deal and has 1 activity. They will be kept, with no contact.`);
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Contact deleted")).toBeVisible();

  expect((await api<{ contact_id: null }>("GET", `/deals/${deal.id}`)).contact_id).toBeNull();
  const kept = await api<{ contact_id: null; deal_id: number }>("GET", `/activities/${activity.id}`);
  expect(kept).toMatchObject({ contact_id: null, deal_id: deal.id });
  void pick;
});
