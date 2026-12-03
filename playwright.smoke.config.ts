import { defineConfig, devices } from "@playwright/test";
import { MOCK_HTTPS_PORT } from "./scripts/mock-env";

// Smoke test (ROADMAP T8.4 steps). By default against the local mock production (production
// build, fresh database, Mailpit; see docs/mock-production.md). Set SMOKE_BASE_URL (plus
// SMOKE_USERNAME / SMOKE_PASSWORD) to run it against a real deployment instead.
const remoteUrl = process.env.SMOKE_BASE_URL;
const mockUrl = `https://localhost:${MOCK_HTTPS_PORT}`;

export default defineConfig({
  testDir: "tests/smoke",
  globalSetup: remoteUrl ? undefined : "./tests/smoke/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  use: {
    baseURL: remoteUrl ?? mockUrl,
    ignoreHTTPSErrors: !remoteUrl, // the mock uses a self-signed certificate
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "android-tablet", use: { ...devices["Galaxy Tab S9"] } },
    { name: "ipad", use: { ...devices["iPad (gen 11)"] } },
  ],
  webServer: remoteUrl
    ? undefined
    : {
        command: "npm run mock:start",
        url: `${mockUrl}/login`,
        ignoreHTTPSErrors: true,
        reuseExistingServer: true,
        timeout: 300_000,
      },
});
