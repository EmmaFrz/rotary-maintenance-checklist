import { expect, type Page } from "@playwright/test";
import { FORM_FIELDS } from "@/lib/form-schema";

export const E2E_USERNAME = "e2e";
export const E2E_PASSWORD = "e2e-password";

export async function logIn(page: Page, next = "/") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Username").fill(E2E_USERNAME);
  await page.getByLabel("Password").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Values that satisfy every field of the form. */
export function sampleFormData(): Record<string, string> {
  return Object.fromEntries(
    FORM_FIELDS.map((f) => {
      if (f.type === "date") return [f.id, "2026-12-01"];
      if (f.type === "number") return [f.id, "12.5"];
      return [f.id, `${f.label} test`.slice(0, f.max)];
    }),
  );
}

export async function fillReportForm(page: Page, data = sampleFormData()) {
  for (const [id, value] of Object.entries(data)) {
    await page.locator(`#field-${id}`).fill(value);
  }
}
