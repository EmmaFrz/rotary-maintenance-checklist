import { expect, test, type Page } from "@playwright/test";
import { drawWithMouse, fillReportForm, logIn, sampleFormData } from "./fixtures";
import { closeDevDb, devDb } from "./seed";

test.afterAll(closeDevDb);

const draftRows = (page: Page) => page.locator("tr[data-draft]");

async function saveDraft(page: Page) {
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("heading", { name: "Draft saved" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("rotary-draft-v1"))).toBeNull();
}

async function searchDashboard(page: Page, text: string) {
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.getByText(/\d+ of \d+ reports/)).toBeVisible();
  await page.getByLabel("Search").fill(text);
}

test("drafts of several motors are saved, listed and finished later", async ({ page }) => {
  const token = crypto.randomUUID().slice(0, 8);
  const email = `draft-${token}@example.com`;
  await logIn(page, "/reports/new");

  // Motor A: the whole form, then saved as a draft
  await fillReportForm(page, { ...sampleFormData(), customerName: `Motor A ${token}` });
  await saveDraft(page);

  // Motor B: only a few fields
  await page.getByRole("button", { name: "New Report" }).click();
  await expect(page.locator("#field-customerName")).toHaveValue("");
  await page.locator("#field-customerName").fill(`Motor B ${token}`);
  await saveDraft(page);

  await searchDashboard(page, token);
  await expect(draftRows(page)).toHaveCount(2);
  await expect(draftRows(page).first()).toContainText(`Motor B ${token}`); // last saved first
  await expect(draftRows(page).first()).toContainText("Draft");

  // Continue Motor A: the data comes back, then email, signatures and send
  await draftRows(page)
    .filter({ hasText: `Motor A ${token}` })
    .getByRole("link", { name: "Continue" })
    .click();
  await expect(page.locator("#field-customerName")).toHaveValue(`Motor A ${token}`);
  await expect(page.locator("#field-serialNo")).toHaveValue("Serial No test");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Customer email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await drawWithMouse(page, page.getByLabel(/Inspected By/));
  await drawWithMouse(page, page.getByLabel("Customer Signature"));
  await page.getByRole("button", { name: "Submit & Send" }).click();
  await expect(page.getByText(new RegExp(`was sent to ${email}`))).toBeVisible({
    timeout: 20_000,
  });

  // Motor A is now a sent report; Motor B is still a draft
  await searchDashboard(page, token);
  await expect(draftRows(page)).toHaveCount(1);
  await expect(draftRows(page)).toContainText(`Motor B ${token}`);
  await expect(page.locator("tr[data-report]")).toHaveCount(1);
  await expect(page.locator("tr[data-report]")).toContainText("Sent");

  // The Draft filter shows only drafts
  await page.getByLabel("Status").selectOption("draft");
  await expect(page.locator("tbody tr")).toHaveCount(1);

  // Delete the draft of Motor B
  page.once("dialog", (d) => void d.accept());
  await draftRows(page).getByRole("button", { name: "Delete" }).click();
  await expect(draftRows(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/\d+ of \d+ reports/)).toBeVisible(); // hydrated
  await page.getByLabel("Search").fill(token);
  await expect(page.locator("tbody tr")).toHaveCount(1);
});

test("opening a draft keeps another unsaved report on the device by saving it", async ({
  page,
}) => {
  const token = crypto.randomUUID().slice(0, 8);
  await logIn(page, "/reports/new");
  await page.locator("#field-customerName").fill(`Saved ${token}`);
  await saveDraft(page);

  // A second report only on this device, never saved as a draft
  await page.getByRole("button", { name: "New Report" }).click();
  await page.locator("#field-customerName").fill(`Unsaved ${token}`);

  await searchDashboard(page, token);
  await draftRows(page).getByRole("link", { name: "Continue" }).click();
  await expect(page.getByRole("dialog", { name: "Another report is in progress" })).toBeVisible();
  await page.getByRole("button", { name: "Save it as draft" }).click();
  await expect(page.locator("#field-customerName")).toHaveValue(`Saved ${token}`);

  await searchDashboard(page, token);
  await expect(draftRows(page)).toHaveCount(2);
  await expect(draftRows(page).filter({ hasText: `Unsaved ${token}` })).toHaveCount(1);

  await devDb().query("DELETE FROM drafts WHERE form_data->>'customerName' LIKE $1", [`%${token}`]);
});

test("a draft that no longer exists says so", async ({ page }) => {
  await logIn(page, `/reports/new?draft=${crypto.randomUUID()}`);
  await expect(page.getByText("This draft was not found.")).toBeVisible();
});
