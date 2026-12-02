import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { POST } from "@/app/api/reports/route";
import { db, pool } from "@/lib/db/client";
import { reports } from "@/lib/db/schema";
import { setNextFormNumber } from "@/lib/db/queries";
import {
  clearMailbox,
  downloadAttachment,
  messageCount,
  waitForMessages,
} from "../fixtures/mailpit";
import { apiRequest } from "./helpers";
import { reportBody, resetDbWithUser } from "./report-helpers";

const ctx = { params: Promise.resolve({}) };
let cookie: string;

const submit = (body: unknown, extra: { cookie?: string; headers?: Record<string, string> } = {}) =>
  POST(
    apiRequest("/api/reports", {
      method: "POST",
      body,
      cookie: extra.cookie ?? cookie,
      headers: extra.headers,
    }),
    ctx,
  );

beforeEach(async () => {
  ({ cookie } = await resetDbWithUser());
  await setNextFormNumber(1000);
  await clearMailbox();
});

afterAll(async () => {
  await db.delete(reports);
  await pool.end();
});

describe("POST /api/reports", () => {
  it("saves the report, emails the PDF and answers 201", async () => {
    const body = reportBody();
    const res = await submit(body);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json).toMatchObject({ formNumber: 1000, emailStatus: "sent" });

    const [row] = await db.select().from(reports).where(eq(reports.id, json.id));
    expect(row.submissionId).toBe(body.submissionId);
    expect(row.formData.customerName).toBe("Acme Corp");
    expect(row.customerEmail).toBe("customer@example.com");
    expect(row.pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(row.inspectorSignature.subarray(1, 4).toString()).toBe("PNG");
    expect(row.sendCount).toBe(1);
    expect(row.firstSentAt).toBeInstanceOf(Date);
    expect(row.lastSentAt).toBeInstanceOf(Date);

    const [message] = await waitForMessages(1);
    expect(message.Subject).toBe("Maintenance Checklist #1000 – Acme Corp");
    expect(Buffer.compare(await downloadAttachment(message), row.pdf)).toBe(0);
  });

  it("assigns increasing numbers", async () => {
    const a = await (await submit(reportBody())).json();
    const b = await (await submit(reportBody())).json();
    expect(b.formNumber).toBe(a.formNumber + 1);
  });

  it("answers 400 with the errors and saves nothing for invalid data", async () => {
    const body = reportBody({
      customerEmail: "nope",
      customerSignature: "data:image/png;base64,AAAA",
    });
    body.formData.customerName = "  ";
    const res = await submit(body);
    expect(res.status).toBe(400);
    const { errors } = await res.json();
    expect(Object.keys(errors).sort()).toEqual(
      ["customerEmail", "customerSignature", "formData.customerName"].sort(),
    );
    expect(await db.select().from(reports)).toHaveLength(0);
  });

  it("a double submission creates one report and sends one email", async () => {
    const body = reportBody();
    const first = await submit(body);
    const second = await submit(body);
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect((await second.json()).id).toBe((await first.json()).id);
    expect(await db.select().from(reports)).toHaveLength(1);
    await waitForMessages(1);
    await new Promise((r) => setTimeout(r, 500));
    expect(await messageCount()).toBe(1);
  });

  it("simultaneous submissions with the same submissionId create one report", async () => {
    const body = reportBody();
    const results = await Promise.all([submit(body), submit(body), submit(body)]);
    const ids = new Set(await Promise.all(results.map(async (r) => (await r.json()).id)));
    expect(ids.size).toBe(1);
    expect(await db.select().from(reports)).toHaveLength(1);
    await waitForMessages(1);
    await new Promise((r) => setTimeout(r, 500));
    expect(await messageCount()).toBe(1);
  });

  it("rejects bodies over 2 MB", async () => {
    const res = await submit(reportBody({ customerSignature: "x".repeat(2 * 1024 * 1024) }));
    expect(res.status).toBe(413);
  });

  it("requires a session and a same-origin request", async () => {
    expect((await submit(reportBody(), { cookie: "session=bad" })).status).toBe(401);
    expect(
      (await submit(reportBody(), { headers: { origin: "https://evil.example" } })).status,
    ).toBe(403);
    expect(await db.select().from(reports)).toHaveLength(0);
  });
});
