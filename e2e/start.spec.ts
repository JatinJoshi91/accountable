import { expect, resetDatabase, test } from "./fixtures";

test.beforeAll(() => resetDatabase());

test("lands on the dashboard with sample data in every section", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Dashboard" })).toHaveClass(/bg-ink/);
  await expect(page.getByRole("heading", { name: "Revenue won by month" })).toBeVisible();
  await expect(page.getByTestId("revenue-chart").locator("path.recharts-curve").first()).toBeVisible();
  await expect(page.getByTestId("follow-up")).toHaveCount(10);
  await expect(page.getByText("4 overdue")).toBeVisible();
  await expect(page.getByText("6 due this week")).toBeVisible();
  await expect(page.getByTestId("tile-won-12m")).toContainText("12 deals won");
  await expect(page.getByTestId("funnel-new")).toContainText("deals");
  await expect(page.getByTestId("won-lost-chart").locator(".recharts-bar-rectangle").first()).toBeVisible();
  await expect(page.getByTestId("recent-activity")).toHaveCount(8);

  for (const [tab, check] of [
    ["Organizations", /of\s+25/],
    ["Contacts", /of\s+60/],
    ["Deals", /of\s+40/],
  ] as const) {
    await page.getByRole("link", { name: tab }).click();
    await expect(page.getByText(check)).toBeVisible();
  }
  await page.getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByTestId("deal-card")).toHaveCount(40);
});
