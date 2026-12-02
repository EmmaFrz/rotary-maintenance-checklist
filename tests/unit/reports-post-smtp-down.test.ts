import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/reports/route";
import { db, pool } from "@/lib/db/client";
import { reports } from "@/lib/db/schema";
import { apiRequest } from "./helpers";
import { reportBody, resetDbWithUser } from "./report-helpers";

// The SMTP server is down: every delivery fails with a connection error.
vi.mock("@/lib/email/send", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/email/send")>()),
  sendReportEmail: vi
    .fn()
    .mockRejectedValue(
      Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:1025"), {
        code: "ESOCKET",
        command: "CONN",
      }),
    ),
}));

let cookie: string;
beforeEach(async () => {
  ({ cookie } = await resetDbWithUser());
});
afterAll(async () => {
  await db.delete(reports);
  await pool.end();
});

describe("POST /api/reports with SMTP down", () => {
  it("keeps the report saved as failed with a technical error summary", async () => {
    const res = await POST(
      apiRequest("/api/reports", { method: "POST", body: reportBody(), cookie }),
      { params: Promise.resolve({}) },
    );
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ emailStatus: "failed" });

    const [row] = await db.select().from(reports);
    expect(row.emailStatus).toBe("failed");
    expect(row.emailError).toBe("ESOCKET CONN");
    expect(row.sendCount).toBe(0);
    expect(row.firstSentAt).toBeNull();
    expect(row.pdf.length).toBeGreaterThan(0);
  });
});
