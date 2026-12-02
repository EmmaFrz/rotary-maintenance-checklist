import { expect, test } from "@playwright/test";
import { drawWithMouse, fillReportForm, goToReview, inkPixels, logIn } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await logIn(page, "/reports/new");
});

test("a reload in the middle of the report recovers everything", async ({ page }) => {
  await goToReview(page);
  await drawWithMouse(page, page.getByLabel(/Inspected By/));
  await expect(page.getByLabel(/Inspected By/)).toHaveAttribute("data-empty", "false");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("rotary-draft-v1")!));

  await page.reload();
  await expect(
    page.getByRole("dialog", { name: "Continue the report in progress?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.locator("[aria-current=step]")).toHaveText(/3 Review & Sign/);
  await expect(page.locator("[data-field=customerName]")).toHaveText("Customer Name test");
  await expect(page.locator("[data-field=customerEmail]")).toHaveText("customer@example.com");
  await expect(page.getByLabel(/Inspected By/)).toHaveAttribute("data-empty", "false");
  await expect.poll(() => inkPixels(page.getByLabel(/Inspected By/))).toBeGreaterThan(0);
  await expect(page.getByLabel("Customer Signature")).toHaveAttribute("data-empty", "true");
  const restored = await page.evaluate(() => JSON.parse(localStorage.getItem("rotary-draft-v1")!));
  expect(restored.submissionId).toBe(saved.submissionId);
});

test("Discard starts a new empty report", async ({ page }) => {
  await fillReportForm(page);
  await page.reload();
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page.locator("#field-customerName")).toHaveValue("");
  expect(await page.evaluate(() => localStorage.getItem("rotary-draft-v1"))).toBeNull();
});

test("an untouched report is not saved", async ({ page }) => {
  await expect(page.locator("#field-customerName")).toBeVisible();
  await page.reload();
  await expect(page.locator("#field-customerName")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
