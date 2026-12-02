import { expect, test } from "@playwright/test";
import { E2E_PASSWORD, E2E_USERNAME } from "./fixtures";

test("pages redirect to login and come back after logging in", async ({ page }) => {
  await page.goto("/reports/new");
  await expect(page).toHaveURL("/login?next=%2Freports%2Fnew");
  await page.getByLabel("Username").fill(E2E_USERNAME);
  await page.getByLabel("Password").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/reports/new");
});

test("APIs answer 401 without a session", async ({ request }) => {
  const res = await request.get("/api/reports");
  expect(res.status()).toBe(401);
});

test("the purge cron is not behind the login but needs its secret", async ({ request }) => {
  const res = await request.get("/api/cron/purge", { maxRedirects: 0 });
  expect(res.status()).toBe(401);
  const wrong = await request.get("/api/cron/purge", {
    headers: { authorization: "Bearer wrong" },
    maxRedirects: 0,
  });
  expect(wrong.status()).toBe(401);
});
