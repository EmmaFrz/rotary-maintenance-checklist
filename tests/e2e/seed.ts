import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import type { Page } from "@playwright/test";
import { SignJWT } from "jose";
import { Pool } from "pg";
import { signaturePng } from "../fixtures/pdf-samples";
import { sampleFormData } from "./fixtures";

const toDataUrl = (png: Uint8Array) =>
  `data:image/png;base64,${Buffer.from(png).toString("base64")}`;

/** Creates a report through the real API with the page's session. */
export async function createReport(
  page: Page,
  formData: Record<string, string> = {},
  customerEmail = `seed-${crypto.randomUUID().slice(0, 8)}@example.com`,
): Promise<{ id: string; formNumber: number; customerEmail: string }> {
  const baseURL = new URL(page.url()).origin;
  const res = await page.request.post("/api/reports", {
    headers: { origin: baseURL },
    data: {
      submissionId: crypto.randomUUID(),
      formData: { ...sampleFormData(), ...formData },
      customerEmail,
      inspectorSignature: toDataUrl(signaturePng()),
      customerSignature: toDataUrl(signaturePng(400, 150, 1)),
    },
  });
  if (!res.ok()) throw new Error(`createReport failed: ${res.status()}`);
  return { ...(await res.json()), customerEmail };
}

let pool: Pool | null = null;

/** Direct access to the dev database (E2E runs against the .env DATABASE_URL). */
export function devDb(): Pool {
  if (!pool) {
    if (!process.env.DATABASE_URL && existsSync(".env")) process.loadEnvFile(".env");
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  }
  return pool;
}

/** Closes the dev database pool (call from afterAll so workers exit cleanly). */
export async function closeDevDb() {
  const p = pool;
  pool = null;
  await p?.end();
}

/** Simulates a failed delivery for a report. */
export async function markFailed(id: string) {
  await devDb().query(
    "UPDATE reports SET email_status = 'failed', email_error = 'ESOCKET CONN' WHERE id = $1",
    [id],
  );
}

/** A variable from the dev .env (the same values the dev server uses). */
export function envVar(name: string): string {
  devDb();
  return process.env[name]!;
}

/** Moves a report's creation date back by `days`. */
export async function ageReport(id: string, days: number) {
  await devDb().query(
    "UPDATE reports SET created_at = now() - make_interval(days => $2) WHERE id = $1",
    [id, days],
  );
}

export async function countReportsTo(customerEmail: string): Promise<number> {
  const { rows } = await devDb().query<{ n: string }>(
    "SELECT count(*) AS n FROM reports WHERE customer_email = $1",
    [customerEmail],
  );
  return Number(rows[0].n);
}

/** A session cookie for `username` whose 24 h ended an hour ago. */
export async function expiredSessionCookie(username: string) {
  const { rows } = await devDb().query<{ id: string }>("SELECT id FROM users WHERE username = $1", [
    username,
  ]);
  const loginTime = Math.floor(Date.now() / 1000) - 25 * 3600;
  const token = await new SignJWT({ username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(rows[0].id)
    .setIssuedAt(loginTime)
    .setExpirationTime(loginTime + 24 * 3600)
    .sign(new TextEncoder().encode(envVar("SESSION_SECRET")));
  return { name: "session", value: token, domain: "localhost", path: "/" };
}

/** Stops the local SMTP server (Mailpit) while `fn` runs. */
export async function withSmtpDown<T>(fn: () => Promise<T>): Promise<T> {
  execSync("docker compose stop mailpit", { stdio: "ignore" });
  try {
    return await fn();
  } finally {
    execSync("docker compose up -d --wait mailpit", { stdio: "ignore" });
  }
}
