import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Download } from "@playwright/test";
import { logIn } from "./fixtures";
import { createReport, devDb, closeDevDb } from "./seed";

test.afterAll(closeDevDb);

const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

async function storedPdfHash(id: string) {
  const { rows } = await devDb().query<{ pdf: Buffer }>("SELECT pdf FROM reports WHERE id = $1", [
    id,
  ]);
  return sha256(rows[0].pdf);
}

async function downloadedHash(download: Download) {
  return sha256(readFileSync((await download.path())!));
}

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

test("Download PDF from the table and the detail gives the stored file", async ({ page }) => {
  const token = crypto.randomUUID().slice(0, 8);
  const report = await createReport(page, { customerName: `Pdf ${token}` });
  const expected = await storedPdfHash(report.id);

  await page.reload();
  await expect(page.locator("tbody tr").first()).toBeVisible(); // hydrated
  await page.getByLabel("Search").fill(token);
  const row = page.locator(`tr[data-report="${report.formNumber}"]`);
  const [fromTable] = await Promise.all([
    page.waitForEvent("download"),
    row.getByRole("button", { name: "Download PDF" }).click(),
  ]);
  expect(fromTable.suggestedFilename()).toBe(`Maintenance-Checklist-${report.formNumber}.pdf`);
  expect(await downloadedHash(fromTable)).toBe(expected);

  await page.goto(`/reports/${report.id}`);
  const [fromDetail] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PDF" }).click(),
  ]);
  expect(await downloadedHash(fromDetail)).toBe(expected);
});
