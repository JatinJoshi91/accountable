import { api, expect, pick, resetDatabase, rowAction, table, test, unique } from "./fixtures";

test.beforeAll(() => resetDatabase());

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

test("add from the top bar, find, sort, edit, keep after a reload", async ({ page }) => {
  const name = unique("Aaa robot cell");
  await page.goto("/deals");
  await page.getByRole("banner").getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await dialog.getByLabel("Name").fill(name);
  await pick(page, "Organization", "Kestrel", "Kestrel Robotics");
  await expect(dialog.getByRole("combobox", { name: "Organization" })).toHaveText("Kestrel Robotics");
  // Contacts at the deal's organization come first.
  await page.getByRole("combobox", { name: "Main contact" }).click();
  await expect(page.getByText("At Kestrel Robotics")).toBeVisible();
  await page.getByRole("listbox").getByRole("option").first().click();
  await dialog.getByLabel("Value (US$)").fill("48,250");
  await dialog.getByLabel("Close date").fill("2031-06-30");
  await expect(dialog.getByText("Expected US$4,825")).toBeVisible();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search deals" }).fill("kestrel");
  await expect(table(page, "Deals").getByRole("row", { name: new RegExp(name) })).toBeVisible();
  await page.getByRole("button", { name: "Name" }).click();
  await expect(table(page, "Deals").getByRole("row").nth(1)).toContainText(name);

  await rowAction(page, name, "Edit");
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel("Probability (%)").fill("35");
  await edit.getByRole("button", { name: "Save" }).click();
  const row = table(page, "Deals").getByRole("row", { name: new RegExp(name) });
  await expect(row).toContainText("35%");
  await expect(row).toContainText("US$48,250");
  await page.reload();
  await expect(table(page, "Deals").getByRole("row", { name: new RegExp(name) })).toContainText("35%");
});

test("stage change from the table's edit dialog (BR1)", async ({ page }) => {
  const org = await api<{ id: number }>("POST", "/organizations", { name: unique("Stage Org") });
  const contact = await api<{ id: number }>("POST", "/contacts", { first_name: "Won", last_name: unique("Over"), organization_id: org.id });
  const name = unique("Stage deal");
  const deal = await api<{ id: number }>("POST", "/deals", {
    name, organization_id: org.id, contact_id: contact.id, value_cents: 1000000, close_date: "2031-01-01", stage: "proposal",
  });
  await page.goto(`/deals?q=${encodeURIComponent(name)}`);
  await rowAction(page, name, "Edit");
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel("Stage").selectOption("won");
  await expect(edit.getByLabel("Probability (%)")).toHaveValue("100");
  await expect(edit.getByLabel("Close date")).toHaveValue(today());
  await edit.getByRole("button", { name: "Save" }).click();
  const row = table(page, "Deals").getByRole("row", { name: new RegExp(name) });
  await expect(row).toContainText("Won");
  await expect(row).toContainText("100%");

  const timeline = await api<{ items: { description: string }[] }>("GET", `/deals/${deal.id}/timeline`);
  expect(timeline.items[0].description).toBe("Moved from Proposal to Won");
  expect((await api<{ status: string }>("GET", `/contacts/${contact.id}`)).status).toBe("customer");
});

test("late deals stand out", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Late only" }).click();
  await expect(page).toHaveURL(/late=true/);
  await expect(table(page, "Deals").getByRole("row")).toHaveCount(5);
  await expect(table(page, "Deals").getByText("Late")).toHaveCount(4);
});

test("delete keeps activities", async ({ page }) => {
  const org = await api<{ id: number }>("POST", "/organizations", { name: unique("Org") });
  const name = unique("Delete me");
  const deal = await api<{ id: number }>("POST", "/deals", { name, organization_id: org.id, value_cents: 100, close_date: "2031-01-01" });
  const contact = await api<{ id: number }>("POST", "/contacts", { first_name: "Keeps" });
  const a = await api<{ id: number }>("POST", "/activities", { type: "note", description: "Kept", deal_id: deal.id, contact_id: contact.id });
  await page.goto(`/deals?q=${encodeURIComponent(name)}`);
  await rowAction(page, name, "Delete");
  const dialog = page.getByRole("dialog", { name: `Delete ${name}?` });
  await expect(dialog).toContainText(`${name} has 1 activity. It will be kept, with no deal.`);
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Deal deleted")).toBeVisible();
  const kept = await api<{ deal_id: null; contact_id: number }>("GET", `/activities/${a.id}`);
  expect(kept).toMatchObject({ deal_id: null, contact_id: contact.id });
});

test("save stays disabled until required fields are filled", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("main").getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
  await dialog.getByLabel("Name").fill("Half done");
  await dialog.getByLabel("Value (US$)").fill("12.345");
  await expect(dialog.getByText("Enter an amount in dollars, such as 12500")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
});
