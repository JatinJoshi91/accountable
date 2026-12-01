import { api, expect, resetDatabase, test, unique } from "./fixtures";

test.beforeAll(() => resetDatabase());

type Rec = { id: number; name: string };

async function makeFamily() {
  const org = await api<Rec>("POST", "/organizations", { name: unique("Family Co"), industry: "Retail", website: "family.example" });
  const contact = await api<Rec>("POST", "/contacts", { first_name: "Mira", last_name: unique("Stone"), organization_id: org.id, job_title: "Buyer" });
  const deal = await api<Rec>("POST", "/deals", {
    name: unique("Family deal"), organization_id: org.id, contact_id: contact.id, value_cents: 4_200_000, close_date: "2031-03-01",
  });
  return { org, contact, deal };
}

test("organization page lists its contacts and deals, and links work", async ({ page }) => {
  const { org, contact, deal } = await makeFamily();
  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByRole("heading", { name: org.name })).toBeVisible();
  await expect(page.getByText("family.example")).toBeVisible();
  await page.getByRole("link", { name: contact.name }).click();
  await expect(page).toHaveURL(`/contacts/${contact.id}`);
  await expect(page.getByRole("heading", { name: contact.name })).toBeVisible();

  // Contact page: organization link and its deals.
  await expect(page.getByRole("link", { name: deal.name })).toBeVisible();
  await page.getByRole("link", { name: org.name }).click();
  await expect(page).toHaveURL(`/organizations/${org.id}`);
  await page.getByRole("link", { name: deal.name }).click();
  await expect(page).toHaveURL(`/deals/${deal.id}`);

  // Deal page: value, links back, stage selector.
  await expect(page.getByText("US$42,000").first()).toBeVisible();
  await expect(page.getByRole("radio", { name: "New" })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("link", { name: contact.name }).click();
  await expect(page).toHaveURL(`/contacts/${contact.id}`);
});

test("table rows open record pages", async ({ page }) => {
  const { org } = await makeFamily();
  await page.goto(`/organizations?q=${encodeURIComponent(org.name)}`);
  await page.getByRole("cell", { name: org.name, exact: true }).click();
  await expect(page).toHaveURL(`/organizations/${org.id}`);
});

test("adding from a record page fills in the link", async ({ page }) => {
  const { org } = await makeFamily();
  await page.goto(`/organizations/${org.id}`);
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await expect(dialog.getByRole("combobox", { name: "Organization" })).toHaveText(org.name);
  await dialog.getByLabel("First name").fill("Second");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Second" })).toBeVisible();

  await page.getByRole("main").getByRole("button", { name: "Add deal" }).click();
  const dealDialog = page.getByRole("dialog", { name: "Add deal" });
  await expect(dealDialog.getByRole("combobox", { name: "Organization" })).toHaveText(org.name);
});

test("deleting from the record page goes back to the list and keeps linked records", async ({ page }) => {
  const { org, contact, deal } = await makeFamily();
  await page.goto(`/organizations/${org.id}`);
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL("/organizations");
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByText(`No organization (was ${org.name})`)).toBeVisible();
  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("heading", { name: contact.name })).toBeVisible();
});

test.describe("a missing record", () => {
  // The page asks for the deal once and gets the expected 404.
  test.use({ allowedConsole: [[/\/api\/deals\/999999/, /404 \(Not Found\)/], { option: true }] });

  test("says so", async ({ page }) => {
    await page.goto("/deals/999999");
    await expect(page.getByText("Deal not found")).toBeVisible();
  });
});
