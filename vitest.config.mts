import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Tests run against the local docker-compose services described in .env.example.
const testEnv = parseEnv(readFileSync(".env.example", "utf8")) as Record<string, string>;

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    env: testEnv,
  },
});
