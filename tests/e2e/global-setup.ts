import { execSync } from "node:child_process";
import { E2E_PASSWORD, E2E_USERNAME } from "./fixtures";

// E2E runs against the dev server and the dev database from .env.
export default function globalSetup() {
  execSync("npm run -s db:migrate", { stdio: "inherit" });
  execSync(`npm run -s user:set -- --username ${E2E_USERNAME} --password ${E2E_PASSWORD}`, {
    stdio: "inherit",
  });
}
