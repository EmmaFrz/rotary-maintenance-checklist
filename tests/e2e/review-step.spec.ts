import { expect, test } from "@playwright/test";
import { drawWithMouse, goToReview, inkPixels, logIn } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await logIn(page, "/reports/new");
  await goToReview(page);
});

test("shows a read-only summary of the form and the email", async ({ page }) => {
  await expect(page.locator("[data-field=customerName]")).toHaveText("Customer Name test");
  await expect(page.locator("[data-field=inspectionDate]")).toHaveText("12/01/2026");
  await expect(page.locator("[data-field=customerEmail]")).toHaveText("customer@example.com");
  await expect(page.locator("main input, main textarea")).toHaveCount(0);
  await expect(page.getByText("Inspected By — Inspected By (name) test")).toBeVisible();
});

test("Submit & Send is enabled only with both signatures and a connection", async ({
  page,
  context,
}) => {
  const submit = page.getByRole("button", { name: "Submit & Send" });
  await expect(submit).toBeDisabled();

  await drawWithMouse(page, page.getByLabel(/Inspected By/));
  await expect(submit).toBeDisabled();

  await drawWithMouse(page, page.getByLabel("Customer Signature"));
  await expect(submit).toBeEnabled();

  await context.setOffline(true);
  await expect(submit).toBeDisabled();
  await context.setOffline(false);
  await expect(submit).toBeEnabled();

  await page.getByRole("button", { name: "Clear" }).nth(1).click();
  await expect(submit).toBeDisabled();
});

test("Edit report clears both signatures after confirming", async ({ page }) => {
  await drawWithMouse(page, page.getByLabel(/Inspected By/));
  await drawWithMouse(page, page.getByLabel("Customer Signature"));

  // Cancelling keeps everything
  page.once("dialog", (d) => {
    expect(d.message()).toBe("Editing will clear both signatures.");
    void d.dismiss();
  });
  await page.getByRole("button", { name: "Edit report" }).click();
  await expect(page.locator("[aria-current=step]")).toHaveText(/3 Review & Sign/);
  expect(await inkPixels(page.getByLabel("Customer Signature"))).toBeGreaterThan(0);

  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Edit report" }).click();
  await expect(page.locator("[aria-current=step]")).toHaveText(/1 Form/);
  await expect(page.locator("#field-customerName")).toHaveValue("Customer Name test");

  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel(/Inspected By/)).toHaveAttribute("data-empty", "true");
  await expect(page.getByLabel("Customer Signature")).toHaveAttribute("data-empty", "true");
  expect(await inkPixels(page.getByLabel("Customer Signature"))).toBe(0);
  await expect(page.getByRole("button", { name: "Submit & Send" })).toBeDisabled();
});
