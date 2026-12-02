import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

const valid = {
  DATABASE_URL: "postgres://u:p@localhost:5432/db",
  SESSION_SECRET: "x".repeat(32),
  SMTP_HOST: "smtp.example.com",
  SMTP_PORT: "465",
  SMTP_SECURE: "true",
  SMTP_USER: "user",
  SMTP_PASS: "pass",
  MAIL_FROM: "Company <service@example.com>",
  COMPANY_EMAIL: "service@example.com",
  CRON_SECRET: "secret",
};

describe("parseEnv", () => {
  it("parses a valid environment", () => {
    const env = parseEnv(valid);
    expect(env.SMTP_PORT).toBe(465);
    expect(env.SMTP_SECURE).toBe(true);
    expect(parseEnv({ ...valid, SMTP_SECURE: "false" }).SMTP_SECURE).toBe(false);
  });

  it("names every missing variable in the error", () => {
    const rest: Record<string, string> = { ...valid };
    delete rest.SMTP_HOST;
    delete rest.CRON_SECRET;
    expect(() => parseEnv(rest)).toThrow(/SMTP_HOST is missing[\s\S]*CRON_SECRET is missing/);
  });

  it("explains invalid values", () => {
    expect(() => parseEnv({ ...valid, SESSION_SECRET: "short" })).toThrow(
      "SESSION_SECRET must be at least 32 characters",
    );
    expect(() => parseEnv({ ...valid, COMPANY_EMAIL: "nope" })).toThrow(
      "COMPANY_EMAIL must be a valid email address",
    );
    expect(() => parseEnv({ ...valid, DATABASE_URL: "mysql://x" })).toThrow("DATABASE_URL");
    expect(() => parseEnv({ ...valid, SMTP_SECURE: "yes" })).toThrow("SMTP_SECURE");
  });

  it("accepts the .env.example template", async () => {
    const { env } = await import("@/lib/env");
    expect(env.SMTP_PORT).toBe(1025);
  });
});
