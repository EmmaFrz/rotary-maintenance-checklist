import { execSync } from "node:child_process";

// First production setup on the mock database: migrations, user and first form number.
export default function globalSetup() {
  execSync("npm run -s mock:setup", { stdio: "inherit" });
}
