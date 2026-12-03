import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { MOCK_FIRST_FORM_NUMBER, MOCK_PASSWORD, MOCK_USERNAME } from "../../scripts/mock-env";
import { downloadAttachment, waitForMessagesTo } from "../fixtures/mailpit";
import { drawWithMouse, goToReview } from "../e2e/fixtures";

// Against the local mock by default. With SMOKE_BASE_URL it runs against a real deployment
// (T8.4); emails then go to that deployment's SMTP server, so Mailpit checks are skipped.
const remote = !!process.env.SMOKE_BASE_URL;
const username = process.env.SMOKE_USERNAME ?? MOCK_USERNAME;
const password = process.env.SMOKE_PASSWORD ?? MOCK_PASSWORD;
const cronSecret = process.env.SMOKE_CRON_SECRET ?? process.env.CRON_SECRET;

const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

async function logIn(page: Page) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login\?next=%2F/);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

test("T8.3: the app answers and the login works", async ({ page, request }) => {
  const login = await request.get("/login");
  expect(login.status()).toBe(200);
  expect(login.headers()["x-frame-options"]).toBe("DENY");
  await logIn(page);
  const cookies = await page.context().cookies();
  const session = cookies.find((c) => c.name === "session")!;
  expect(session.httpOnly).toBe(true);
  expect(session.secure).toBe(true); // production build
});

test("T8.4: send a real report to a test address, download it and resend it", async ({ page }) => {
  const email = `smoke-${crypto.randomUUID().slice(0, 8)}@example.com`;
  await logIn(page);

  // Send
  await page.getByRole("link", { name: "New Report" }).click();
  await goToReview(page, email);
  await drawWithMouse(page, page.getByLabel(/Inspected By/));
  await drawWithMouse(page, page.getByLabel("Customer Signature"));
  await page.getByRole("button", { name: "Submit & Send" }).click();
  const confirmation = page.getByText(
    new RegExp(`Report #(\\d+) was sent to ${email} with a copy to the company\\.`),
  );
  await expect(confirmation).toBeVisible({ timeout: 30_000 });
  const formNumber = Number((await confirmation.textContent())!.match(/#(\d+)/)![1]);
  expect(formNumber).toBeGreaterThanOrEqual(MOCK_FIRST_FORM_NUMBER);

  let sentPdf: string | null = null;
  if (!remote) {
    const [sent] = await waitForMessagesTo(email);
    expect(sent.Subject).toBe(`Maintenance Checklist #${formNumber} – Customer Name test`);
    expect(sent.Attachments.map((a) => a.FileName)).toEqual([
      `Maintenance-Checklist-${formNumber}.pdf`,
    ]);
    sentPdf = sha256(await downloadAttachment(sent));
  }

  // Download from the Dashboard
  await page.getByRole("link", { name: "Go to Dashboard" }).click();
  const row = page.locator(`tr[data-report="${formNumber}"]`);
  await expect(row).toContainText("Sent");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    row.getByRole("button", { name: "Download PDF" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe(`Maintenance-Checklist-${formNumber}.pdf`);
  const downloaded = readFileSync((await download.path())!);
  expect(downloaded.subarray(0, 5).toString()).toBe("%PDF-");
  if (sentPdf) expect(sha256(downloaded)).toBe(sentPdf);

  // Resend
  page.once("dialog", (d) => void d.accept());
  await row.getByRole("button", { name: "Resend" }).click();
  await expect(row.getByRole("button", { name: "Resend" })).toBeEnabled({ timeout: 30_000 });
  await expect(row).toContainText("Sent");
  if (!remote) {
    const both = await waitForMessagesTo(email, 2);
    expect(sha256(await downloadAttachment(both[0]))).toBe(sentPdf);
  }
});

test("T8.3: the daily purge answers only with CRON_SECRET", async ({ request }) => {
  expect((await request.get("/api/cron/purge")).status()).toBe(401);
  test.skip(!cronSecret, "no CRON_SECRET available");
  const res = await request.get("/api/cron/purge", {
    headers: { authorization: `Bearer ${cronSecret}` },
  });
  expect(res.status()).toBe(200);
  expect(await res.json()).toHaveProperty("deleted");
});
