import { defineConfig, devices } from "@playwright/test";
import { MOCK_HTTPS_PORT } from "./scripts/mock-env";

// Smoke test (ROADMAP T8.4 steps) against the mock production: production build, fresh
// database, Mailpit as the SMTP server. See docs/mock-production.md.
export default defineConfig({
  testDir: "tests/smoke",
  globalSetup: "./tests/smoke/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: `https://localhost:${MOCK_HTTPS_PORT}`,
    ignoreHTTPSErrors: true, // self-signed certificate
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "android-tablet", use: { ...devices["Galaxy Tab S9"] } },
    { name: "ipad", use: { ...devices["iPad (gen 11)"] } },
  ],
  webServer: {
    command: "npm run mock:start",
    url: `https://localhost:${MOCK_HTTPS_PORT}/login`,
    ignoreHTTPSErrors: true,
    reuseExistingServer: true,
    timeout: 300_000,
  },
});
