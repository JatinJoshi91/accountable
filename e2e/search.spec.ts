import { expect, resetDatabase, test } from "./fixtures";

test.beforeAll(() => resetDatabase());

test("top bar search opens each kind of record (D2)", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("combobox", { name: "Search everything" });
  const results = page.getByRole("listbox", { name: "Search results" });

  await search.fill("ironridge");
  await expect(results.getByText("Organizations")).toBeVisible();
  await results.getByRole("option", { name: /^Ironridge Manufacturing/ }).click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(page.getByRole("heading", { name: "Ironridge Manufacturing" })).toBeVisible();

  // Contacts and deals, and keyboard choice.
  await search.fill("ironridge");
  await expect(results.getByText("Contacts")).toBeVisible();
  await expect(results.getByText("Deals")).toBeVisible();
  const firstContact = results.getByRole("option").nth(1);
  const contactName = (await firstContact.innerText()).split("\n")[0].replace(/\s+Ironridge.*$/, "").trim();
  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/contacts\/\d+$/);
  await expect(page.getByRole("heading", { name: contactName })).toBeVisible();

  await search.fill("ironridge");
  const deal = results.getByRole("option").last();
  const dealText = await deal.innerText();
  await deal.click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(dealText.split(/\s{2,}|\n/)[0].replace(/\s+Ironridge.*$/, "").trim());
});

test("at most five of each, and a message when nothing matches", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("combobox", { name: "Search everything" });
  await search.fill("a");
  const results = page.getByRole("listbox", { name: "Search results" });
  await expect(results.getByRole("option")).toHaveCount(15);
  await search.fill("zzzz-nothing");
  await expect(results.getByText('Nothing found for "zzzz-nothing"')).toBeVisible();
});
