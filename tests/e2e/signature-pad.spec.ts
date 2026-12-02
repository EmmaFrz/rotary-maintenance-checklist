import { expect, test, type Locator, type Page } from "@playwright/test";
import { fillReportForm, logIn } from "./fixtures";

/** Number of painted pixels in the canvas. */
const inkPixels = (canvas: Locator) =>
  canvas.evaluate((c: HTMLCanvasElement) => {
    const { data } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++;
    return n;
  });

async function drawWithMouse(page: Page, canvas: Locator) {
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 30);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + 30 + i * 20, box.y + 30 + i * 8);
  await page.mouse.up();
}

/** Draws with synthetic touch pointer events, as a finger on a tablet would. */
async function drawWithTouch(canvas: Locator) {
  await canvas.evaluate((c: HTMLCanvasElement) => {
    const r = c.getBoundingClientRect();
    const fire = (target: EventTarget, type: string, x: number, y: number, buttons: number) =>
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 7,
          pointerType: "touch",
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
  });
}

test.beforeEach(async ({ page }) => {
  await logIn(page, "/reports/new");
  await fillReportForm(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Customer email").fill("customer@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
});

test("draws with the mouse and Clear empties it", async ({ page }) => {
  const canvas = page.getByLabel(/Inspected By/);
  await expect(canvas).toHaveAttribute("data-empty", "true");
  await drawWithMouse(page, canvas);
  await expect(canvas).toHaveAttribute("data-empty", "false");
  expect(await inkPixels(canvas)).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Clear" }).first().click();
  await expect(canvas).toHaveAttribute("data-empty", "true");
  expect(await inkPixels(canvas)).toBe(0);
});

test("draws with touch and the page does not scroll", async ({ page }) => {
  const canvas = page.locator("canvas").nth(1);
  await expect(canvas).toHaveCSS("touch-action", "none");
  const scrollBefore = await page.evaluate(() => window.scrollY);
  await drawWithTouch(canvas);
  await expect(canvas).toHaveAttribute("data-empty", "false");
  expect(await inkPixels(canvas)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
});

test("keeps the signature when the tablet rotates", async ({ page }) => {
  const canvas = page.locator("canvas").first();
  await drawWithMouse(page, canvas);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.height, height: size.width });
  await expect.poll(() => canvas.evaluate((c: HTMLCanvasElement) => c.width)).not.toBe(0);
  await expect.poll(() => inkPixels(canvas)).toBeGreaterThan(0);
  await page.setViewportSize(size);
  await expect.poll(() => inkPixels(canvas)).toBeGreaterThan(0);
  await expect(canvas).toHaveAttribute("data-empty", "false");
});

test("the canvas is scaled to devicePixelRatio", async ({ page }) => {
  const canvas = page.locator("canvas").first();
  const { width, cssWidth, ratio } = await canvas.evaluate((c: HTMLCanvasElement) => ({
    width: c.width,
    cssWidth: c.offsetWidth,
    ratio: window.devicePixelRatio,
  }));
  expect(width).toBe(cssWidth * ratio);
});
