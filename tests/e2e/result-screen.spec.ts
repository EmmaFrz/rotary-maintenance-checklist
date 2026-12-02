import { expect, test, type Page } from "@playwright/test";
import { drawWithMouse, goToReview, logIn } from "./fixtures";

async function signAndSubmit(page: Page) {
  await drawWithMouse(page, page.getByLabel(/Inspected By/));
  await drawWithMouse(page, page.getByLabel("Customer Signature"));
  await page.getByRole("button", { name: "Submit & Send" }).click();
}

const json = (status: number, body: unknown) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(body),
});

test.beforeEach(async ({ page }) => {
  await logIn(page, "/reports/new");
  await goToReview(page);
});

test("sent: shows the number, the email and the next actions", async ({ page }) => {
  let body: Record<string, unknown> = {};
  await page.route("/api/reports", async (route) => {
    body = route.request().postDataJSON();
    await new Promise((r) => setTimeout(r, 300));
    await route.fulfill(json(201, { id: "x", formNumber: 291052, emailStatus: "sent" }));
  });
  await signAndSubmit(page);
  await expect(page.getByRole("button", { name: "Sending…" })).toBeDisabled();
  await expect(
    page.getByText("Report #291052 was sent to customer@example.com with a copy to the company."),
  ).toBeVisible();
  expect(body.customerEmail).toBe("customer@example.com");
  expect(String(body.inspectorSignature)).toMatch(/^data:image\/png;base64,/);
  expect((body.formData as Record<string, string>).customerName).toBe("Customer Name test");

  await page.getByRole("button", { name: "New Report" }).click();
  await expect(page.locator("#field-customerName")).toHaveValue("");
});

test("saved without email: explains it can be resent", async ({ page }) => {
  await page.route("/api/reports", (route) =>
    route.fulfill(json(201, { id: "x", formNumber: 7, emailStatus: "failed" })),
  );
  await signAndSubmit(page);
  await expect(
    page.getByText(
      "Report #7 was saved, but the email could not be sent. You can resend it from the Dashboard.",
    ),
  ).toBeVisible();
  await page.getByRole("link", { name: "Go to Dashboard" }).click();
  await expect(page).toHaveURL("/");
});

test("not saved: Try again keeps everything and reuses the submissionId", async ({ page }) => {
  const ids: string[] = [];
  let fail = true;
  await page.route("/api/reports", (route) => {
    ids.push(route.request().postDataJSON().submissionId);
    return fail
      ? route.fulfill(json(500, { error: "Something went wrong" }))
      : route.fulfill(json(201, { id: "x", formNumber: 8, emailStatus: "sent" }));
  });
  await signAndSubmit(page);
  await expect(page.getByText("The report was not sent")).toBeVisible();

  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(/Report #8 was sent/)).toBeVisible();
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
});

test("not saved on a network error", async ({ page }) => {
  await page.route("/api/reports", (route) => route.abort("internetdisconnected"));
  await signAndSubmit(page);
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("rotary-draft-v1")!));
  expect(draft.customerSignature).toMatch(/^data:image\/png/);
});
