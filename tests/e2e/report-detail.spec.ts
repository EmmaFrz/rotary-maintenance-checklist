import { expect, test } from "@playwright/test";
import { logIn } from "./fixtures";
import { createReport, markFailed, closeDevDb } from "./seed";

test.afterAll(closeDevDb);

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

test("opens a report from the Dashboard and shows its data read-only", async ({ page }) => {
  const token = crypto.randomUUID().slice(0, 8);
  const report = await createReport(page, {
    customerName: `Detail ${token}`,
    inspectionDate: "2026-11-20",
    oilFilterPressDrop: "30",
  });
  await page.reload();
  await expect(page.locator("tbody tr").first()).toBeVisible(); // hydrated
  await page.getByLabel("Search").fill(token);
  await page
    .locator(`tr[data-report="${report.formNumber}"]`)
    .getByRole("link", { name: "View" })
    .click();

  await expect(page).toHaveURL(`/reports/${report.id}`);
  await expect(page.getByRole("heading", { name: `Report #${report.formNumber}` })).toBeVisible();
  await expect(page.locator("[data-field=customerName]")).toHaveText(`Detail ${token}`);
  await expect(page.locator("[data-field=inspectionDate]")).toHaveText("11/20/2026");
  await expect(page.locator("[data-field=oilFilterPressDrop]")).toContainText("CHANGE");
  await expect(page.locator("[data-field=sentTo]")).toHaveText(report.customerEmail);
  await expect(page.locator("[data-field=status]")).toHaveText("Sent");
  await expect(page.locator("[data-field=sendCount]")).toHaveText("1");
  await expect(page.locator("[data-field=firstSentAt]")).toHaveText(/\d{2}\/\d{2}\/\d{4}/);

  for (const name of [/Inspected By/, "Customer Signature"]) {
    const img = page.getByRole("img", { name });
    await expect(img).toBeVisible();
    expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  }

  // No way to edit
  await expect(page.locator("main input, main textarea, main select")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /edit|delete/i })).toHaveCount(0);

  await page.getByRole("link", { name: "Back to Dashboard" }).click();
  await expect(page).toHaveURL("/");
});

test("shows the last error of a failed report", async ({ page }) => {
  const report = await createReport(page);
  await markFailed(report.id);
  await page.goto(`/reports/${report.id}`);
  await expect(page.locator("[data-field=status]")).toHaveText("Failed");
  await expect(page.locator("[data-field=emailError]")).toHaveText("ESOCKET CONN");
});

test("an unknown report shows not found", async ({ page }) => {
  await page.goto(`/reports/${crypto.randomUUID()}`);
  await expect(page.getByText("Report not found. Reports are kept for 90 days.")).toBeVisible();
});
