import { execSync } from "node:child_process";
import { E2E_LOCK_USERNAME, E2E_PASSWORD, E2E_USERNAME } from "./fixtures";

// E2E runs against the dev server and the dev database from .env.
export default function globalSetup() {
  execSync("npm run -s db:migrate", { stdio: "inherit" });
  for (const username of [E2E_USERNAME, E2E_LOCK_USERNAME]) {
    execSync(`npm run -s user:set -- --username ${username} --password ${E2E_PASSWORD}`, {
      stdio: "inherit",
    });
  }
}
