import { expect, test } from "@playwright/test";
import { FORM_FIELDS } from "@/lib/form-schema";
import { todayISO } from "@/lib/dates";
import { fillReportForm, logIn } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await logIn(page, "/reports/new");
});

test("Continue validates every required field and scrolls to the first error", async ({ page }) => {
  await expect(page.getByText("Form No.: assigned when sent")).toBeVisible();
  await page.locator("#field-comments").fill("Only comments");
  await page.getByRole("button", { name: "Continue" }).click();

  // date is prefilled and comments typed: the other 27 fields are flagged
  await expect(page.locator("[aria-invalid=true]")).toHaveCount(FORM_FIELDS.length - 2);
  await expect(page.locator("#field-customerName")).toBeFocused();
  await expect(page.locator("#field-customerName")).toBeInViewport();
  await expect(page.locator("#field-customerName-error")).toHaveText("Required");
  await expect(page.locator("[aria-current=step]")).toHaveText(/1 Form/);
});

test("errors clear as fields are filled and Continue moves to step 2", async ({ page }) => {
  await page.getByRole("button", { name: "Continue" }).click();
  await fillReportForm(page);
  await expect(page.locator("[aria-invalid=true]")).toHaveCount(0);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("[aria-current=step]")).toHaveText(/2 Customer Email/);
});

test("rejects an invalid pressure", async ({ page }) => {
  await fillReportForm(page);
  await page.locator("#field-oilFilterPressDrop").fill("1000");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#field-oilFilterPressDrop-error")).toContainText("0 to 999.99");
  await expect(page.locator("#field-oilFilterPressDrop")).toBeFocused();
});

test("date defaults to today in New York", async ({ page }) => {
  await expect(page.locator("#field-inspectionDate")).toHaveValue(todayISO());
});

test("fields use the right keyboard, max length and touch-friendly sizes", async ({ page }) => {
  await expect(page.locator("#field-oilFilterPressDrop")).toHaveAttribute("inputmode", "decimal");
  await expect(page.locator("#field-customerName")).toHaveAttribute("maxlength", "60");
  await expect(page.locator("#field-serialNo")).toHaveAttribute("autocapitalize", "none");
  const sizes = await page
    .locator("header, form")
    .locator("input, textarea, button")
    .evaluateAll((els) =>
      els
        .filter((el) => (el as HTMLElement).offsetParent !== null)
        .map((el) => ({
          font: parseFloat(getComputedStyle(el).fontSize),
          height: el.getBoundingClientRect().height,
        })),
    );
  for (const { font, height } of sizes) {
    expect(font).toBeGreaterThanOrEqual(16);
    expect(height).toBeGreaterThanOrEqual(44);
  }
});

test("two columns in landscape, one in portrait", async ({ page }) => {
  // inspectionDate and customerName are the first two fields of the Header section
  const sameRow = async () => {
    const a = await page.locator("#field-inspectionDate").boundingBox();
    const b = await page.locator("#field-customerName").boundingBox();
    return a!.y === b!.y;
  };
  await page.setViewportSize({ width: 820, height: 1180 });
  expect(await sameRow()).toBe(false);
  await page.setViewportSize({ width: 1180, height: 820 });
  await expect.poll(sameRow).toBe(true);
});
