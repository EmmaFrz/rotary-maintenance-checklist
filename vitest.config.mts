import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Tests run against the local docker-compose services described in .env.example,
// using the separate rotary_test database.
const testEnv = parseEnv(readFileSync(".env.example", "utf8")) as Record<string, string>;
testEnv.DATABASE_URL = testEnv.DATABASE_URL.replace(/\/rotary$/, "/rotary_test");
Object.assign(process.env, testEnv);

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    env: testEnv,
    globalSetup: ["tests/setup/global-db.ts"],
    fileParallelism: false,
    // bcrypt cost 12 takes ~0.5 s per hash; login tests run several in a row.
    testTimeout: 20_000,
  },
});
