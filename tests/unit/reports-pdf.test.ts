import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { GET } from "@/app/api/reports/[id]/pdf/route";
import { db, pool } from "@/lib/db/client";
import { reports } from "@/lib/db/schema";
import { apiRequest } from "./helpers";
import { POST } from "@/app/api/reports/route";
import { reportBody, resetDbWithUser } from "./report-helpers";

let cookie: string;
let id: string;
const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const download = (reportId: string, withCookie = cookie) =>
  GET(apiRequest(`/api/reports/${reportId}/pdf`, { cookie: withCookie }), {
    params: Promise.resolve({ id: reportId }),
  });

beforeAll(async () => {
  ({ cookie } = await resetDbWithUser());
  const res = await POST(
    apiRequest("/api/reports", { method: "POST", body: reportBody(), cookie }),
    {
      params: Promise.resolve({}),
    },
  );
  ({ id } = await res.json());
});

afterAll(async () => {
  await db.delete(reports);
  await pool.end();
});

describe("GET /api/reports/[id]/pdf", () => {
  it("returns exactly the stored PDF as an attachment", async () => {
    const res = await download(id);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    const [row] = await db.select().from(reports).where(eq(reports.id, id));
    expect(res.headers.get("content-disposition")).toBe(
      `attachment; filename="Maintenance-Checklist-${row.formNumber}.pdf"`,
    );
    const body = new Uint8Array(await res.arrayBuffer());
    expect(sha256(body)).toBe(sha256(row.pdf));
  });

  it("answers 404 for unknown ids and reports older than 90 days", async () => {
    expect((await download(crypto.randomUUID())).status).toBe(404);
    await db
      .update(reports)
      .set({ createdAt: sql`now() - make_interval(days => 91)` })
      .where(eq(reports.id, id));
    expect((await download(id)).status).toBe(404);
  });

  it("requires a session", async () => {
    expect((await download(id, "")).status).toBe(401);
  });
});
