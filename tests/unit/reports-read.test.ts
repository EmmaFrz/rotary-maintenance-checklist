import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { GET as list } from "@/app/api/reports/route";
import { GET as detail } from "@/app/api/reports/[id]/route";
import { db, pool } from "@/lib/db/client";
import { reports } from "@/lib/db/schema";
import { insertReport } from "@/lib/db/queries";
import { signaturePng } from "../fixtures/pdf-samples";
import { validFormData } from "../fixtures/report";
import { apiRequest } from "./helpers";
import { resetDbWithUser } from "./report-helpers";

let cookie: string;
const ids: Record<string, string> = {};
const png = Buffer.from(signaturePng(60, 20));

async function addReport(formNumber: number, daysAgo = 0) {
  const user = (await db.query.users.findFirst())!;
  const saved = await insertReport({
    submissionId: crypto.randomUUID(),
    formNumber,
    formData: validFormData({ customerName: `Customer ${formNumber}` }),
    customerEmail: `c${formNumber}@example.com`,
    inspectorSignature: png,
    customerSignature: png,
    pdf: Buffer.from("%PDF-1.7"),
    emailStatus: "sent",
    createdBy: user.id,
  });
  if (daysAgo) {
    await db
      .update(reports)
      .set({ createdAt: sql`now() - make_interval(days => ${daysAgo})` })
      .where(eq(reports.id, saved!.id));
  }
  ids[formNumber] = saved!.id;
}

const getList = () => list(apiRequest("/api/reports", { cookie }), { params: Promise.resolve({}) });
const getDetail = (id: string, withCookie = cookie) =>
  detail(apiRequest(`/api/reports/${id}`, { cookie: withCookie }), {
    params: Promise.resolve({ id }),
  });

beforeAll(async () => {
  ({ cookie } = await resetDbWithUser());
  await addReport(10);
  await addReport(12);
  await addReport(11, 89); // still inside the 90 days
  await addReport(5, 91); // too old
});

afterAll(async () => {
  await db.delete(reports);
  await pool.end();
});

describe("GET /api/reports", () => {
  it("lists the last 90 days by number, highest first, without signatures or PDF", async () => {
    const res = await getList();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.map((r: { formNumber: number }) => r.formNumber)).toEqual([12, 11, 10]);
    expect(Object.keys(body[0]).sort()).toEqual(
      [
        "id",
        "formNumber",
        "formData",
        "customerEmail",
        "emailStatus",
        "emailError",
        "sendCount",
        "firstSentAt",
        "lastSentAt",
        "createdAt",
      ].sort(),
    );
    expect(body[0].formData.customerName).toBe("Customer 12");
  });

  it("requires a session", async () => {
    const res = await list(apiRequest("/api/reports"), { params: Promise.resolve({}) });
    expect(res.status).toBe(401);
  });
});

describe("GET /api/reports/[id]", () => {
  it("returns the report with both signatures as PNG data URLs", async () => {
    const res = await getDetail(ids[10]);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.formNumber).toBe(10);
    expect(body.customerEmail).toBe("c10@example.com");
    expect(body.inspectorSignature).toBe(`data:image/png;base64,${png.toString("base64")}`);
    expect(body.customerSignature).toMatch(/^data:image\/png;base64,/);
    expect(body.pdf).toBeUndefined();
  });

  it("answers 404 for unknown ids, invalid ids and reports older than 90 days", async () => {
    expect((await getDetail(crypto.randomUUID())).status).toBe(404);
    expect((await getDetail("not-a-uuid")).status).toBe(404);
    expect((await getDetail(ids[5])).status).toBe(404);
  });

  it("requires a session", async () => {
    expect((await getDetail(ids[10], "")).status).toBe(401);
  });
});
