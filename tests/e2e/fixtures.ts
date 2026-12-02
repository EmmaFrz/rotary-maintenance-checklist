import { expect, type Locator, type Page } from "@playwright/test";
import { FORM_FIELDS } from "@/lib/form-schema";

export const E2E_USERNAME = "e2e";
export const E2E_PASSWORD = "e2e-password";
/** A second user only for the lockout test, so the main user is never locked. */
export const E2E_LOCK_USERNAME = "e2e-lock";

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

/** Fills step 1 and step 2 and lands on Review & Sign. */
export async function goToReview(page: Page, email = "customer@example.com") {
  await fillReportForm(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Customer email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
}

/** Number of painted pixels in the canvas. */
export const inkPixels = (canvas: Locator) =>
  canvas.evaluate((c: HTMLCanvasElement) => {
    const { data } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++;
    return n;
  });

export async function drawWithMouse(page: Page, canvas: Locator) {
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 30);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + 30 + i * 20, box.y + 30 + i * 8);
  await page.mouse.up();
}

/** Draws with synthetic pointer events, as a finger (touch) or a stylus (pen) would. */
export async function drawWithTouch(canvas: Locator, pointerType: "touch" | "pen" = "touch") {
  await canvas.scrollIntoViewIfNeeded();
  await canvas.evaluate((c: HTMLCanvasElement, pointerType: string) => {
    const r = c.getBoundingClientRect();
    const fire = (target: EventTarget, type: string, x: number, y: number, buttons: number) =>
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 7,
          pointerType,
          isPrimary: true,
          buttons,
          pressure: buttons ? 0.5 : 0,
          clientX: r.left + x,
          clientY: r.top + y,
        }),
      );
    fire(c, "pointerdown", 20, 20, 1);
    for (let i = 1; i <= 10; i++) fire(c, "pointermove", 20 + i * 15, 20 + i * 6, 1);
    fire(c, "pointerup", 170, 80, 0);
  }, pointerType);
}
