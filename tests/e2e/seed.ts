import { existsSync } from "node:fs";
import type { Page } from "@playwright/test";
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

/** Simulates a failed delivery for a report. */
export async function markFailed(id: string) {
  await devDb().query(
    "UPDATE reports SET email_status = 'failed', email_error = 'ESOCKET CONN' WHERE id = $1",
    [id],
  );
}
