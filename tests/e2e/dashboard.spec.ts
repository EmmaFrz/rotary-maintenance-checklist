import { expect, test } from "@playwright/test";
import { logIn } from "./fixtures";
import { createReport, markFailed, closeDevDb } from "./seed";

test.afterAll(closeDevDb);

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

test("filters by text, date and status in the browser", async ({ page }) => {
  const token = crypto.randomUUID().slice(0, 8);
  const old = await createReport(page, {
    customerName: `Alpha ${token}`,
    inspectionDate: "2020-01-15",
  });
  const recent = await createReport(page, {
    customerName: `Beta ${token}`,
    inspectionDate: "2026-11-30",
  });
  await markFailed(recent.id);

  await page.reload();
  await expect(page.getByText("Reports are kept for 90 days.")).toBeVisible();
  const rows = page.locator("tbody tr");
  const row = (n: number) => page.locator(`tr[data-report="${n}"]`);
  await expect(row(recent.formNumber)).toBeVisible();

  // Text search: case-insensitive, over every field
  await page.getByLabel("Search").fill(token.toUpperCase());
  await expect(rows).toHaveCount(2);
  await expect(row(recent.formNumber)).toBeVisible(); // highest number first
  await expect(rows.first()).toHaveAttribute("data-report", String(recent.formNumber));

  // By email and by number
  await page.getByLabel("Search").fill(old.customerEmail);
  await expect(rows).toHaveCount(1);
  await page.getByLabel("Search").fill(String(recent.formNumber));
  await expect(row(recent.formNumber)).toBeVisible();

  // Date range on Date of Inspection
  await page.getByLabel("Search").fill(token);
  await page.getByLabel("From", { exact: true }).fill("2020-01-01");
  await page.getByLabel("To", { exact: true }).fill("2020-01-31");
  await expect(rows).toHaveCount(1);
  await expect(row(old.formNumber)).toContainText("01/15/2020");
  await page.getByLabel("From", { exact: true }).fill("");
  await page.getByLabel("To", { exact: true }).fill("");

  // Status
  await page.getByLabel("Status").selectOption("failed");
  await expect(rows).toHaveCount(1);
  await expect(row(recent.formNumber)).toContainText("Failed");
  await page.getByLabel("Status").selectOption("sent");
  await expect(rows).toHaveCount(1);
  await expect(row(old.formNumber)).toContainText("Sent");
  await page.getByLabel("Status").selectOption("all");
  await expect(rows).toHaveCount(2);
});

test("shows the columns and no horizontal page scroll in portrait", async ({ page }) => {
  await createReport(page);
  await page.reload();
  for (const header of [
    "Form No.",
    "Date of Inspection",
    "Customer Name",
    "Brand & Model",
    "Serial No.",
    "Sent to",
    "Status",
    "Last sent",
  ]) {
    await expect(page.getByRole("columnheader", { name: header, exact: true })).toBeVisible();
  }
  await page.setViewportSize({ width: 768, height: 1024 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});

test("shows an error with Retry when the list cannot load", async ({ page }) => {
  let fail = true;
  await page.route("/api/reports", (route) =>
    fail ? route.fulfill({ status: 500, body: "{}" }) : route.continue(),
  );
  await page.reload();
  await expect(page.getByText("The reports could not be loaded.")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator("tbody tr").first()).toBeVisible();
});

test("shows the empty state", async ({ page }) => {
  await page.route("/api/reports", (route) => route.fulfill({ json: [] }));
  await page.route("/api/drafts", (route) => route.fulfill({ json: [] }));
  await page.reload();
  await expect(page.getByText("No reports in the last 90 days.")).toBeVisible();
});
