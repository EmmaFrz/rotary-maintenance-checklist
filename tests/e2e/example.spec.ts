import { expect, test } from "@playwright/test";

test("app responds", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Maintenance Checklist");
});
