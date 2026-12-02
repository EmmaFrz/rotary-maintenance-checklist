import { afterAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "@/lib/db/client";
import { reports, users } from "@/lib/db/schema";
import { validFormData } from "../fixtures/report";

afterAll(async () => {
  await db.delete(reports);
  await db.delete(users);
  await pool.end();
});

describe("database schema", () => {
  it("inserts and reads a report with binary columns", async () => {
    const [user] = await db
      .insert(users)
      .values({ username: "db-test", passwordHash: "hash" })
      .returning();

    const {
      rows: [{ n }],
    } = await pool.query<{ n: string }>("SELECT nextval('report_number_seq') AS n");
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const pdf = Buffer.from("%PDF-1.7 test");

    const [inserted] = await db
      .insert(reports)
      .values({
        submissionId: crypto.randomUUID(),
        formNumber: Number(n),
        formData: validFormData({ customerName: "Acme" }),
        customerEmail: "customer@example.com",
        inspectorSignature: png,
        customerSignature: png,
        pdf,
        emailStatus: "pending",
        createdBy: user.id,
      })
      .returning({ id: reports.id });

    const [read] = await db.select().from(reports).where(eq(reports.id, inserted.id));
    expect(read.formNumber).toBe(Number(n));
    expect(read.formData).toEqual(validFormData({ customerName: "Acme" }));
    expect(Buffer.compare(read.inspectorSignature, png)).toBe(0);
    expect(read.pdf.toString()).toBe("%PDF-1.7 test");
    expect(read.sendCount).toBe(0);
    expect(read.createdAt).toBeInstanceOf(Date);
  });

  it("rejects an unknown email_status", async () => {
    const error = await db
      .execute(
        sql`INSERT INTO reports (submission_id, form_number, form_data, customer_email,
        inspector_signature, customer_signature, pdf, email_status, created_by)
        SELECT gen_random_uuid(), 999999, '{}', 'x@example.com', decode('00', 'hex'),
          decode('00', 'hex'), decode('00', 'hex'), 'bogus', id
        FROM users LIMIT 1`,
      )
      .catch((e: Error) => e);
    expect((error as Error & { cause: { constraint: string } }).cause.constraint).toBe(
      "reports_email_status_check",
    );
  });
});
