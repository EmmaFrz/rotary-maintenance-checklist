import { readFileSync } from "node:fs";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { GET } from "@/app/api/cron/purge/route";
import { db, pool } from "@/lib/db/client";
import { reports } from "@/lib/db/schema";
import { insertReport } from "@/lib/db/queries";
import { validFormData } from "../fixtures/report";
import { apiRequest } from "./helpers";
import { resetDbWithUser } from "./report-helpers";

const purge = (authorization?: string) =>
  GET(
    apiRequest("/api/cron/purge", {
      headers: authorization ? { authorization } : {},
    }),
    { params: Promise.resolve({}) },
  );

async function addReport(formNumber: number, ageSql: string) {
  const user = (await db.query.users.findFirst())!;
  const saved = await insertReport({
    submissionId: crypto.randomUUID(),
    formNumber,
    formData: validFormData(),
    customerEmail: "c@example.com",
    inspectorSignature: Buffer.from([1]),
    customerSignature: Buffer.from([1]),
    pdf: Buffer.from("%PDF"),
    emailStatus: "sent",
    createdBy: user.id,
  });
  await db
    .update(reports)
    .set({ createdAt: sql.raw(`now() - interval '${ageSql}'`) })
    .where(eq(reports.id, saved!.id));
}

beforeEach(async () => {
  await resetDbWithUser();
  await addReport(1, "91 days");
  await addReport(2, "90 days 1 hour");
  await addReport(3, "89 days 23 hours");
  await addReport(4, "0 days");
});

afterAll(async () => {
  await db.delete(reports);
  await pool.end();
});

describe("GET /api/cron/purge", () => {
  it("deletes only reports older than 90 days", async () => {
    const res = await purge(`Bearer ${process.env.CRON_SECRET}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleted: 2, deletedDrafts: 0 });
    const left = await db.select({ n: reports.formNumber }).from(reports);
    expect(left.map((r) => r.n).sort()).toEqual([3, 4]);
  });

  it("answers 401 without the secret or with a wrong one, and deletes nothing", async () => {
    expect((await purge()).status).toBe(401);
    expect((await purge("Bearer wrong")).status).toBe(401);
    expect((await purge(process.env.CRON_SECRET)).status).toBe(401);
    expect(await db.select().from(reports)).toHaveLength(4);
  });

  it("is scheduled daily in vercel.json", () => {
    const config = JSON.parse(readFileSync("vercel.json", "utf8"));
    expect(config.crons).toEqual([{ path: "/api/cron/purge", schedule: "0 9 * * *" }]);
  });
});
