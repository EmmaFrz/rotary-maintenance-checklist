import { expect, test } from "@playwright/test";
import { E2E_USERNAME, logIn } from "./fixtures";

test("a correct login opens the dashboard", async ({ page }) => {
  await logIn(page);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Maintenance Checklist" })).toBeVisible();
});

test("an incorrect login shows the generic error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Username").fill(E2E_USERNAME);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Invalid username or password.")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("login respects ?next= and skips the form when already logged in", async ({ page }) => {
  await logIn(page, "/reports/new");
  await expect(page).toHaveURL("/reports/new");
  await page.goto(`/login?next=/`);
  await expect(page).toHaveURL("/");
  await page.goto(`/login?next=//evil.example`);
  await expect(page).toHaveURL("/");
  await expect(page.getByLabel("Password")).toHaveCount(0);
});
