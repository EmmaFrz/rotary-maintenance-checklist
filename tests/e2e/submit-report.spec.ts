import { expect, test, type Page } from "@playwright/test";
import { downloadAttachment, waitForMessagesTo } from "../fixtures/mailpit";
import { E2E_PASSWORD, E2E_USERNAME, drawWithMouse, goToReview, logIn } from "./fixtures";

const uniqueEmail = () => `customer-${crypto.randomUUID().slice(0, 8)}@example.com`;

async function signBoth(page: Page) {
  await drawWithMouse(page, page.getByLabel(/Inspected By/));
  await drawWithMouse(page, page.getByLabel("Customer Signature"));
}

test("login → fill → email → sign → send, and the email reaches Mailpit", async ({ page }) => {
  const email = uniqueEmail();
  await logIn(page, "/reports/new");
  await goToReview(page, email);
  await signBoth(page);
  await page.getByRole("button", { name: "Submit & Send" }).click();

  const confirmation = page.getByText(
    new RegExp(`Report #(\\d+) was sent to ${email} with a copy to the company\\.`),
  );
  await expect(confirmation).toBeVisible({ timeout: 20_000 });
  const formNumber = (await confirmation.textContent())!.match(/#(\d+)/)![1];

  const [message] = await waitForMessagesTo(email);
  expect(message.Subject).toBe(`Maintenance Checklist #${formNumber} – Customer Name test`);
  expect(message.Cc.map((a) => a.Address)).toEqual(["service@example.com"]);
  expect(message.Attachments).toHaveLength(1);
  expect(message.Attachments[0].FileName).toBe(`Maintenance-Checklist-${formNumber}.pdf`);
  expect((await downloadAttachment(message)).subarray(0, 5).toString()).toBe("%PDF-");

  // The server confirmed: the device copy is gone
  expect(await page.evaluate(() => localStorage.getItem("rotary-draft-v1"))).toBeNull();
});

test("an expired session sends to login and the report is still there afterwards", async ({
  page,
  context,
}) => {
  const email = uniqueEmail();
  await logIn(page, "/reports/new");
  await goToReview(page, email);
  await signBoth(page);

  await context.clearCookies(); // the 24 h session ends
  await page.getByRole("button", { name: "Submit & Send" }).click();
  await expect(page).toHaveURL("/login?next=%2Freports%2Fnew");

  await page.getByLabel("Username").fill(E2E_USERNAME);
  await page.getByLabel("Password").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/reports/new");

  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("[aria-current=step]")).toHaveText(/3 Review & Sign/);
  await expect(page.getByLabel("Customer Signature")).toHaveAttribute("data-empty", "false");
  await page.getByRole("button", { name: "Submit & Send" }).click();
  await expect(page.getByText(new RegExp(`was sent to ${email}`))).toBeVisible({ timeout: 20_000 });
  await waitForMessagesTo(email);
});
