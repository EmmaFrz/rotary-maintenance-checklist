import { expect, test } from "@playwright/test";
import { fillReportForm, logIn } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await logIn(page, "/reports/new");
  await fillReportForm(page);
  await page.getByRole("button", { name: "Continue" }).click();
});

test("an invalid email cannot continue", async ({ page }) => {
  const email = page.getByLabel("Customer email");
  await expect(email).toHaveAttribute("type", "email");
  await expect(email).toHaveAttribute("autocapitalize", "none");
  await expect(
    page.getByText("The report will be emailed to this address and a copy to the company."),
  ).toBeVisible();

  await email.fill("customer@");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter a valid email address")).toBeVisible();
  await expect(page.locator("[aria-current=step]")).toHaveText(/2 Customer Email/);
});

test("a valid email continues to Review & Sign", async ({ page }) => {
  await page.getByLabel("Customer email").fill("customer@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("[aria-current=step]")).toHaveText(/3 Review & Sign/);
});

test("Back returns to the form with the data kept", async ({ page }) => {
  await page.getByLabel("Customer email").fill("customer@example.com");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.locator("[aria-current=step]")).toHaveText(/1 Form/);
  await expect(page.locator("#field-customerName")).toHaveValue("Customer Name test");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Customer email")).toHaveValue("customer@example.com");
});
