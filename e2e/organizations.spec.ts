import { api, expect, pick, resetDatabase, rowAction, table, test, unique } from "./fixtures";

test.beforeAll(() => resetDatabase());

test("add, find, sort, page, edit and keep after a reload", async ({ page }) => {
  const name = unique("Aardvark Analytics");
  await page.goto("/organizations");
  await expect(table(page, "Organizations").getByRole("row")).toHaveCount(26); // heading + 25

  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Website").fill("aardvark.example");
  await dialog.getByLabel("Industry").fill("Software");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();

  // 26 organizations now: the second page holds one.
  await expect(page.getByText(/Showing\s+1\s+to\s+25\s+of\s+26/)).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText(/Showing\s+26\s+to\s+26\s+of\s+26/)).toBeVisible();
  await expect(page).toHaveURL(/page=2/);
  await page.getByRole("button", { name: "Previous" }).click();

  // Sorted by name, it comes first; descending, it doesn't.
  const firstCell = table(page, "Organizations").getByRole("row").nth(1).getByRole("cell").first();
  await expect(firstCell).toHaveText(name);
  await page.getByRole("button", { name: "Name" }).click();
  await expect(page).toHaveURL(/sort=name&order=desc/);
  await expect(firstCell).toHaveText("Westbrook College");

  await page.getByRole("searchbox", { name: "Search organizations" }).fill("aardvark");
  await expect(table(page, "Organizations").getByRole("row")).toHaveCount(2);
  await expect(page).toHaveURL(/q=aardvark/);

  await rowAction(page, name, "Edit");
  const edit = page.getByRole("dialog", { name: "Edit organization" });
  await expect(edit.getByLabel("Website")).toHaveValue("https://aardvark.example");
  await edit.getByLabel("Industry").fill("Finance");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(table(page, "Organizations").getByRole("cell", { name: "Finance" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Search organizations" })).toHaveValue("aardvark");
  await expect(table(page, "Organizations").getByRole("cell", { name: "Finance" })).toBeVisible();
});

test("sorting by a number column", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Contacts" }).click();
  await expect(page).toHaveURL(/sort=contact_count&order=desc/);
  const cells = table(page, "Organizations").getByRole("row").locator("td:nth-child(4)");
  await expect
    .poll(async () => {
      const numbers = (await cells.allInnerTexts()).map(Number);
      return numbers.length > 0 && numbers.every((n, i) => i === 0 || numbers[i - 1] >= n);
    })
    .toBe(true);
});

test("delete asks first and keeps contacts and deals", async ({ page }) => {
  const orgName = unique("Doomed Ltd");
  const org = await api<{ id: number }>("POST", "/organizations", { name: orgName });
  const contact = await api<{ id: number }>("POST", "/contacts", { first_name: "Kept", last_name: "Person", organization_id: org.id });
  const dealName = unique("Orphan deal");
  const deal = await api<{ id: number }>("POST", "/deals", {
    name: dealName, organization_id: org.id, contact_id: contact.id, value_cents: 500000, close_date: "2030-01-01",
  });

  await page.goto(`/organizations?q=${encodeURIComponent(orgName)}`);
  await rowAction(page, orgName, "Delete");
  const dialog = page.getByRole("dialog", { name: `Delete ${orgName}?` });
  await expect(dialog).toContainText(`${orgName} has 1 contact and 1 deal. They will be kept, with no organization.`);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(table(page, "Organizations").getByRole("cell", { name: orgName, exact: true })).toBeVisible();

  await rowAction(page, orgName, "Delete");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Organization deleted")).toBeVisible();
  await expect(page.getByText("No organizations match your search")).toBeVisible();

  const keptContact = await api<{ organization_id: number | null }>("GET", `/contacts/${contact.id}`);
  expect(keptContact.organization_id).toBeNull();

  // The deal shows the former name, and still saves with no organization.
  await page.goto(`/deals?q=${encodeURIComponent(dealName)}`);
  await expect(table(page, "Deals").getByText(`No organization (was ${orgName})`)).toBeVisible();
  await rowAction(page, dealName, "Edit");
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await expect(edit.getByText(`No organization (was ${orgName})`)).toBeVisible();
  await edit.getByLabel("Value (US$)").fill("6000");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();
  await expect(table(page, "Deals").getByText("US$6,000").first()).toBeVisible();
  const saved = await api<{ value_cents: number; organization_id: null }>("GET", `/deals/${deal.id}`);
  expect(saved).toMatchObject({ value_cents: 600000, organization_id: null });

  await page.reload();
  await expect(table(page, "Deals").getByText(`No organization (was ${orgName})`)).toBeVisible();
  void pick;
});
