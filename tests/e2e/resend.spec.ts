import { expect, test } from "@playwright/test";
import { downloadAttachment, waitForMessagesTo } from "../fixtures/mailpit";
import { logIn } from "./fixtures";
import { createReport, markFailed, closeDevDb } from "./seed";

test.afterAll(closeDevDb);

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

test("Resend from the table asks for confirmation and sends the same PDF again", async ({
  page,
}) => {
  const token = crypto.randomUUID().slice(0, 8);
  const report = await createReport(page, { customerName: `Resend ${token}` });
  await markFailed(report.id);
  const [first] = await waitForMessagesTo(report.customerEmail);

  await page.reload();
  await expect(page.locator("tbody tr").first()).toBeVisible(); // hydrated
  await page.getByLabel("Search").fill(token);
  const row = page.locator(`tr[data-report="${report.formNumber}"]`);
  await expect(row).toContainText("Failed");

  // Cancelling sends nothing
  page.once("dialog", (d) => void d.dismiss());
  await row.getByRole("button", { name: "Resend" }).click();

  page.once("dialog", (d) => {
    expect(d.message()).toBe(
      `Resend report #${report.formNumber} to ${report.customerEmail} with a copy to the company?`,
    );
    void d.accept();
  });
  await row.getByRole("button", { name: "Resend" }).click();
  await expect(row).toContainText("Sent");

  const messages = await waitForMessagesTo(report.customerEmail, 2);
  expect(messages).toHaveLength(2);
  expect(messages[0].Subject).toBe(first.Subject);
  expect(
    Buffer.compare(await downloadAttachment(messages[0]), await downloadAttachment(first)),
  ).toBe(0);

  await page.goto(`/reports/${report.id}`);
  await expect(page.locator("[data-field=sendCount]")).toHaveText("2");
});

test("Resend from the detail updates the status on screen", async ({ page }) => {
  const report = await createReport(page);
  await page.goto(`/reports/${report.id}`);
  await expect(page.locator("[data-field=sendCount]")).toHaveText("1");
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Resend" }).click();
  await expect(page.locator("[data-field=sendCount]")).toHaveText("2");
  await waitForMessagesTo(report.customerEmail, 2);
});

test("Resend is disabled without a connection", async ({ page, context }) => {
  const report = await createReport(page);
  await page.goto(`/reports/${report.id}`);
  const button = page.getByRole("button", { name: "Resend" });
  await expect(button).toBeEnabled();
  await context.setOffline(true);
  await expect(button).toBeDisabled();
  await context.setOffline(false);
  await expect(button).toBeEnabled();
});
