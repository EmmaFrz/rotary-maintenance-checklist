import { expect, test } from "@playwright/test";
import { fillReportForm, logIn } from "./fixtures";

test("CHANGE appears live above the limit and does not block Continue", async ({ page }) => {
  await logIn(page, "/reports/new");
  const oil = page.locator("#field-oilFilterPressDrop");
  const alert = page.getByText("Greater than 25 psi — change the filter");

  await oil.fill("25");
  await expect(alert).toBeHidden();
  await oil.fill("25.01");
  await expect(alert).toBeVisible();
  await expect(page.getByText("CHANGE", { exact: true })).toBeVisible();

  await page.locator("#field-separatorPressDrop").fill("9.01");
  await expect(page.getByText("Greater than 9 psi — change the separator")).toBeVisible();

  await fillReportForm(page);
  await oil.fill("30");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("[aria-current=step]")).toHaveText(/2 Customer Email/);
});
