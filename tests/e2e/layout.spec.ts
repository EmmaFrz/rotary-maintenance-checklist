import { expect, test } from "@playwright/test";
import { logIn } from "./fixtures";

test.beforeEach(async ({ page }) => logIn(page));

test("navigates between the Dashboard and New Report tabs", async ({ page }) => {
  await page.getByRole("link", { name: "New Report" }).click();
  await expect(page).toHaveURL("/reports/new");
  await expect(page.getByRole("link", { name: "New Report" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("shows the offline banner while the network is down", async ({ page, context }) => {
  const banner = page.getByText("No internet connection. Reconnect to send reports.");
  await expect(banner).toBeHidden();
  await context.setOffline(true);
  await expect(banner).toBeVisible();
  await context.setOffline(false);
  await expect(banner).toBeHidden();
});

test("Log out returns to the login page and ends the session", async ({ page }) => {
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page).toHaveURL("/login?next=%2F");
});

test("the page has no horizontal scroll at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});

test("sends the security headers", async ({ request }) => {
  const res = await request.get("/login");
  expect(res.headers()["x-frame-options"]).toBe("DENY");
  expect(res.headers()["referrer-policy"]).toBe("no-referrer");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
});
