import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { POST as submit } from "@/app/api/reports/route";
import { POST as resend } from "@/app/api/reports/[id]/resend/route";
import { db, pool } from "@/lib/db/client";
import { reports } from "@/lib/db/schema";
import { clearMailbox, downloadAttachment, waitForMessages } from "../fixtures/mailpit";
import { apiRequest } from "./helpers";
import { reportBody, resetDbWithUser } from "./report-helpers";

let cookie: string;
let id: string;
const call = (reportId: string, headers?: Record<string, string>) =>
  resend(apiRequest(`/api/reports/${reportId}/resend`, { method: "POST", cookie, headers }), {
    params: Promise.resolve({ id: reportId }),
  });

beforeEach(async () => {
  ({ cookie } = await resetDbWithUser());
  await clearMailbox();
  const res = await submit(
    apiRequest("/api/reports", { method: "POST", body: reportBody(), cookie }),
    { params: Promise.resolve({}) },
  );
  ({ id } = await res.json());
  await waitForMessages(1);
});

afterAll(async () => {
  await db.delete(reports);
  await pool.end();
});

describe("POST /api/reports/[id]/resend", () => {
  it("sends the same stored PDF to the same recipients and updates the counters", async () => {
    const [before] = await db.select().from(reports).where(eq(reports.id, id));
    await new Promise((r) => setTimeout(r, 20));

    const res = await call(id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ emailStatus: "sent", sendCount: 2, emailError: null });
    expect(new Date(body.lastSentAt).getTime()).toBeGreaterThan(before.lastSentAt!.getTime());

    const [after] = await db.select().from(reports).where(eq(reports.id, id));
    expect(after.firstSentAt).toEqual(before.firstSentAt);

    const messages = await waitForMessages(2);
    for (const m of messages) {
      expect(m.To.map((a) => a.Address)).toEqual(["customer@example.com"]);
      expect(m.Cc.map((a) => a.Address)).toEqual(["service@example.com"]);
      expect(m.Subject).toBe(messages[0].Subject);
      expect(Buffer.compare(await downloadAttachment(m), after.pdf)).toBe(0);
    }
  });

  it("answers 404 for unknown and expired reports", async () => {
    expect((await call(crypto.randomUUID())).status).toBe(404);
    await db
      .update(reports)
      .set({ createdAt: sql`now() - make_interval(days => 91)` })
      .where(eq(reports.id, id));
    expect((await call(id)).status).toBe(404);
  });

  it("rejects other origins", async () => {
    expect((await call(id, { origin: "https://evil.example" })).status).toBe(403);
  });
});
