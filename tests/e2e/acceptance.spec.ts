import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { FORM_FIELDS } from "@/lib/form-schema";
import { downloadAttachment, waitForMessagesTo } from "../fixtures/mailpit";
import {
  E2E_LOCK_USERNAME,
  E2E_PASSWORD,
  E2E_USERNAME,
  drawWithMouse,
  drawWithTouch,
  fillReportForm,
  goToReview,
  inkPixels,
  logIn,
} from "./fixtures";
import {
  ageReport,
  countReportsTo,
  createReport,
  devDb,
  envVar,
  expiredSessionCookie,
  markFailed,
  withSmtpDown,
  closeDevDb,
} from "./seed";

// One test per automatable acceptance criterion of SPEC 17, run on the iPad and Android
// tablet projects. Feature specs cover each area in more depth.

test.afterAll(closeDevDb);

const uniqueEmail = () => `ac-${crypto.randomUUID().slice(0, 8)}@example.com`;
const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const step = (page: Page) => page.locator("[aria-current=step]");

async function signBoth(page: Page) {
  await drawWithMouse(page, page.getByLabel(/Inspected By/));
  await drawWithMouse(page, page.getByLabel("Customer Signature"));
}

async function attemptLogin(page: Page, username: string, password: string) {
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("AC-01 login: success, generic error, lock after 5 failures", async ({ page }) => {
  await devDb().query(
    "UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE username = $1",
    [E2E_LOCK_USERNAME],
  );
  await page.goto("/login");
  for (let i = 0; i < 5; i++) {
    await attemptLogin(page, E2E_LOCK_USERNAME, "wrong");
    await expect(page.getByText("Invalid username or password.")).toBeVisible();
  }
  await attemptLogin(page, E2E_LOCK_USERNAME, E2E_PASSWORD);
  await expect(page.getByText("Too many attempts. Please try again later.")).toBeVisible();
  const { rows } = await devDb().query<{ minutes: number }>(
    "SELECT extract(epoch FROM locked_until - now()) / 60 AS minutes FROM users WHERE username = $1",
    [E2E_LOCK_USERNAME],
  );
  expect(Number(rows[0].minutes)).toBeGreaterThan(14);

  await attemptLogin(page, E2E_USERNAME, E2E_PASSWORD);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

test("AC-02 after 24 h any action goes to login and the report in progress survives", async ({
  page,
  context,
}) => {
  await logIn(page, "/reports/new");
  await fillReportForm(page);
  await context.addCookies([await expiredSessionCookie(E2E_USERNAME)]);

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2F/);
  await page.goto("/login?next=%2Freports%2Fnew");
  await attemptLogin(page, E2E_USERNAME, E2E_PASSWORD);
  await expect(page).toHaveURL("/reports/new");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#field-customerName")).toHaveValue("Customer Name test");
});

test("AC-03 without a session pages redirect to login and APIs answer 401", async ({
  page,
  request,
}) => {
  await page.goto("/reports/new");
  await expect(page).toHaveURL("/login?next=%2Freports%2Fnew");
  for (const path of ["/api/reports", `/api/reports/${crypto.randomUUID()}`]) {
    expect((await request.get(path)).status()).toBe(401);
  }
});

test("AC-04 step 1 cannot continue with empty fields and marks each one", async ({ page }) => {
  await logIn(page, "/reports/new");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("[aria-invalid=true]")).toHaveCount(FORM_FIELDS.length - 1); // date is prefilled
  await expect(step(page)).toHaveText(/1 Form/);
});

test("AC-05 CHANGE above the limits only, and it does not block", async ({ page }) => {
  await logIn(page, "/reports/new");
  await fillReportForm(page);
  const change = page.getByText("CHANGE", { exact: true });
  await page.locator("#field-oilFilterPressDrop").fill("25");
  await page.locator("#field-separatorPressDrop").fill("9");
  await expect(change).toHaveCount(0);
  await page.locator("#field-oilFilterPressDrop").fill("25.01");
  await expect(change).toHaveCount(1);
  await page.locator("#field-separatorPressDrop").fill("9.01");
  await expect(change).toHaveCount(2);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(step(page)).toHaveText(/2 Customer Email/);
});

test("AC-06 an invalid email cannot pass step 2", async ({ page }) => {
  await logIn(page, "/reports/new");
  await fillReportForm(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Customer email").fill("not-an-email");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(step(page)).toHaveText(/2 Customer Email/);
});

test("AC-07 Submit needs both signatures; Clear and Edit report clear them", async ({ page }) => {
  await logIn(page, "/reports/new");
  await goToReview(page);
  const submit = page.getByRole("button", { name: "Submit & Send" });
  await drawWithMouse(page, page.getByLabel(/Inspected By/));
  await expect(submit).toBeDisabled();
  await drawWithMouse(page, page.getByLabel("Customer Signature"));
  await expect(submit).toBeEnabled();
  await page.getByRole("button", { name: "Clear" }).first().click();
  await expect(submit).toBeDisabled();
  await drawWithMouse(page, page.getByLabel(/Inspected By/));

  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Edit report" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel(/Inspected By/)).toHaveAttribute("data-empty", "true");
  await expect(page.getByLabel("Customer Signature")).toHaveAttribute("data-empty", "true");
});

test("AC-08 finger, pen and mouse signing; no page movement; rotation keeps it", async ({
  page,
}) => {
  await logIn(page, "/reports/new");
  await goToReview(page);
  const inspector = page.getByLabel(/Inspected By/);
  const customer = page.getByLabel("Customer Signature");
  await expect(inspector).toHaveCSS("touch-action", "none");

  await customer.scrollIntoViewIfNeeded();
  const scrollY = await page.evaluate(() => window.scrollY);
  await drawWithTouch(customer, "touch");
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
  await page.getByRole("button", { name: "Clear" }).nth(1).click();
  await drawWithTouch(customer, "pen");
  await drawWithMouse(page, inspector);
  await expect(inspector).toHaveAttribute("data-empty", "false");
  await expect(customer).toHaveAttribute("data-empty", "false");

  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.height, height: size.width });
  await expect.poll(() => inkPixels(inspector)).toBeGreaterThan(0);
  await expect.poll(() => inkPixels(customer)).toBeGreaterThan(0);
});

test("AC-09 sending assigns the next number and emails the customer with a company copy", async ({
  page,
}) => {
  await logIn(page, "/reports/new");
  const before = await createReport(page);
  const email = uniqueEmail();
  await page.goto("/reports/new");
  await goToReview(page, email);
  await signBoth(page);
  await page.getByRole("button", { name: "Submit & Send" }).click();
  await expect(page.getByText(`Report #${before.formNumber + 1} was sent to ${email}`)).toBeVisible(
    {
      timeout: 20_000,
    },
  );

  const [message] = await waitForMessagesTo(email);
  expect(message.To.map((a) => a.Address)).toEqual([email]);
  expect(message.Cc.map((a) => a.Address)).toEqual(["service@example.com"]);
  expect(message.Subject).toBe(
    `Maintenance Checklist #${before.formNumber + 1} – Customer Name test`,
  );
  expect(message.Text).toContain("Please find attached the maintenance checklist");
  expect(message.Attachments).toHaveLength(1);
  expect(message.Attachments[0].ContentType).toBe("application/pdf");
});

test("AC-10 tapping Submit & Send twice creates one report and one email", async ({ page }) => {
  const email = uniqueEmail();
  await logIn(page, "/reports/new");
  await goToReview(page, email);
  await signBoth(page);
  await page.getByRole("button", { name: "Submit & Send" }).dblclick();
  await expect(page.getByText(/was sent to/)).toBeVisible({ timeout: 20_000 });
  await waitForMessagesTo(email);
  await page.waitForTimeout(1000);
  expect(await countReportsTo(email)).toBe(1);
  expect(await waitForMessagesTo(email)).toHaveLength(1);
});

test("AC-11 the emailed PDF is one Letter page with the red number", async ({ page }) => {
  await logIn(page);
  const report = await createReport(page);
  const [message] = await waitForMessagesTo(report.customerEmail);
  const doc = await PDFDocument.load(await downloadAttachment(message));
  expect(doc.getPageCount()).toBe(1);
  const { width, height } = doc.getPage(0).getSize();
  expect([width, height]).toEqual([612, 792]);
  expect(doc.getTitle()).toBe(`Maintenance Checklist ${report.formNumber}`);
  // Layout, values, signatures, name and overlap checks: tests/unit/pdf-*.test.ts
});

test("AC-12 if SMTP fails the report is saved as Failed and can be resent", async ({ page }) => {
  const email = uniqueEmail();
  await logIn(page, "/reports/new");
  await goToReview(page, email);
  await signBoth(page);
  await withSmtpDown(async () => {
    await page.getByRole("button", { name: "Submit & Send" }).click();
    await expect(page.getByText(/was saved, but the email could not be sent/)).toBeVisible({
      timeout: 25_000,
    });
  });

  await page.getByRole("link", { name: "Go to Dashboard" }).click();
  await page.getByLabel("Search").fill(email);
  const row = page.locator("tbody tr");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Failed");
  page.once("dialog", (d) => void d.accept());
  await row.getByRole("button", { name: "Resend" }).click();
  await expect(row).toContainText("Sent");
  await waitForMessagesTo(email);
});

test("AC-13 Dashboard shows the last 90 days newest first; filters work without reloading", async ({
  page,
}) => {
  await logIn(page);
  const token = crypto.randomUUID().slice(0, 8);
  const old = await createReport(page, { customerName: `Old ${token}` });
  const a = await createReport(page, { customerName: `A ${token}`, inspectionDate: "2026-11-01" });
  const b = await createReport(page, { customerName: `B ${token}`, inspectionDate: "2026-11-20" });
  await markFailed(a.id);
  await ageReport(old.id, 91);

  await page.reload();
  await expect(page.locator("tbody tr").first()).toBeVisible();
  let reloads = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/api/reports")) reloads++;
  });
  await page.getByLabel("Search").fill(token);
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toHaveAttribute("data-report", String(b.formNumber));
  await page.getByLabel("From", { exact: true }).fill("2026-11-15");
  await expect(rows).toHaveCount(1);
  await page.getByLabel("From", { exact: true }).fill("");
  await page.getByLabel("Status").selectOption("failed");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveAttribute("data-report", String(a.formNumber));
  expect(reloads).toBe(0);
});

test("AC-14 the detail shows all data and signatures with no way to edit", async ({ page }) => {
  await logIn(page);
  const report = await createReport(page, { serialNo: "SN-AC14" });
  await page.goto(`/reports/${report.id}`);
  await expect(page.locator("[data-field=serialNo]")).toHaveText("SN-AC14");
  await expect(page.locator("[data-field]")).toHaveCount(FORM_FIELDS.length + 5); // fields + email data
  await expect(page.getByRole("img", { name: "Customer Signature" })).toBeVisible();
  await expect(page.locator("main input, main textarea, main select")).toHaveCount(0);
});

test("AC-15 Download PDF gives exactly the PDF that was sent", async ({ page }) => {
  await logIn(page);
  const report = await createReport(page);
  const [message] = await waitForMessagesTo(report.customerEmail);
  const sent = sha256(await downloadAttachment(message));
  await page.goto(`/reports/${report.id}`);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PDF" }).click(),
  ]);
  expect(sha256(readFileSync((await download.path())!))).toBe(sent);
});

test("AC-16 Resend confirms, sends the same PDF to the same recipients and updates the data", async ({
  page,
}) => {
  await logIn(page);
  const report = await createReport(page);
  const [first] = await waitForMessagesTo(report.customerEmail);
  await page.goto(`/reports/${report.id}`);
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Resend" }).click();
  await expect(page.locator("[data-field=sendCount]")).toHaveText("2");
  const messages = await waitForMessagesTo(report.customerEmail, 2);
  expect(messages[0].Cc.map((a) => a.Address)).toEqual(["service@example.com"]);
  expect(sha256(await downloadAttachment(messages[0]))).toBe(
    sha256(await downloadAttachment(first)),
  );
});

test("AC-17 the purge deletes reports older than 90 days and needs CRON_SECRET", async ({
  page,
  request,
}) => {
  await logIn(page);
  const old = await createReport(page);
  const recent = await createReport(page);
  await ageReport(old.id, 91);
  expect((await request.get("/api/cron/purge")).status()).toBe(401);

  const res = await request.get("/api/cron/purge", {
    headers: { authorization: `Bearer ${envVar("CRON_SECRET")}` },
  });
  expect(res.status()).toBe(200);
  expect((await res.json()).deleted).toBeGreaterThanOrEqual(1);
  expect(await countReportsTo(old.customerEmail)).toBe(0);
  expect(await countReportsTo(recent.customerEmail)).toBe(1);
});

test("AC-18 offline: banner, and neither send nor resend", async ({ page, context }) => {
  await logIn(page);
  const report = await createReport(page);
  await page.goto("/reports/new");
  await goToReview(page);
  await signBoth(page);
  await context.setOffline(true);
  await expect(page.getByText("No internet connection. Reconnect to send reports.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit & Send" })).toBeDisabled();
  await context.setOffline(false);
  await page.goto(`/reports/${report.id}`);
  await expect(page.getByRole("button", { name: "Resend" })).toBeEnabled();
  await context.setOffline(true);
  await expect(page.getByRole("button", { name: "Resend" })).toBeDisabled();
  await context.setOffline(false);
});

test("AC-19 English UI, PDF and email with MM/DD/YYYY dates", async ({ page }) => {
  await logIn(page);
  const report = await createReport(page, { inspectionDate: "2026-07-04" });
  expect(await page.getAttribute("html", "lang")).toBe("en");
  await page.goto(`/reports/${report.id}`);
  await expect(page.locator("[data-field=inspectionDate]")).toHaveText("07/04/2026");
  await expect(page.locator("[data-field=firstSentAt]")).toHaveText(/^\d{2}\/\d{2}\/\d{4}, /);
  const [message] = await waitForMessagesTo(report.customerEmail);
  expect(message.Text).toContain("inspection performed on 07/04/2026");
  expect(message.Subject).toMatch(/^Maintenance Checklist #\d+ – /);
});
