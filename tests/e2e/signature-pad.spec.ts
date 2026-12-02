import { expect, test } from "@playwright/test";
import { drawWithMouse, drawWithTouch, fillReportForm, inkPixels, logIn } from "./fixtures";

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
  await canvas.scrollIntoViewIfNeeded();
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
