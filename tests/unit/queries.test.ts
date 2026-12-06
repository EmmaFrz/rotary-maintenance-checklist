import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "@/lib/db/client";
import { reports, users } from "@/lib/db/schema";
import {
  deleteReportsCreatedBefore,
  removeUser,
  setNextFormNumber,
  upsertUser,
} from "@/lib/db/queries";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

beforeEach(async () => {
  await db.delete(reports);
  await db.delete(users);
});

afterAll(async () => {
  await db.delete(reports);
  await db.delete(users);
  await pool.end();
});

describe("upsertUser", () => {
  it("creates the user with a bcrypt cost-12 hash", async () => {
    await upsertUser("tech", await hashPassword("first-pass"));
    const [user] = await db.select().from(users).where(eq(users.username, "tech"));
    expect(user.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword("first-pass", user.passwordHash)).toBe(true);
  });

  it("replaces the password and clears the login lock", async () => {
    await upsertUser("tech", await hashPassword("first-pass"));
    await db.update(users).set({ failedLoginCount: 5, lockedUntil: new Date(Date.now() + 60_000) });

    await upsertUser("tech", await hashPassword("second-pass"));
    const all = await db.select().from(users);
    expect(all).toHaveLength(1);
    expect(await verifyPassword("second-pass", all[0].passwordHash)).toBe(true);
    expect(all[0].failedLoginCount).toBe(0);
    expect(all[0].lockedUntil).toBeNull();
  });
});

describe("setNextFormNumber", () => {
  const nextval = async () =>
    Number((await pool.query("SELECT nextval('report_number_seq') AS n")).rows[0].n);

  it("makes the next number equal to n", async () => {
    await setNextFormNumber(291052);
    expect(await nextval()).toBe(291052);
    expect(await nextval()).toBe(291053);
  });

  it("refuses a number that is already used", async () => {
    await upsertUser("tech", "hash");
    const [user] = await db.select().from(users);
    await db.execute(sql`INSERT INTO reports (submission_id, form_number, form_data, customer_email,
      inspector_signature, customer_signature, pdf, email_status, created_by)
      VALUES (gen_random_uuid(), 500, '{}', 'x@example.com', decode('00', 'hex'), decode('00', 'hex'), decode('00', 'hex'), 'sent', ${user.id})`);
    await expect(setNextFormNumber(500)).rejects.toThrow("must be greater than 500");
  });
});

describe("removeUser", () => {
  const userId = async (username: string) =>
    (await db.select().from(users).where(eq(users.username, username)))[0]?.id;

  it("moves the user's reports to another user, then deletes it", async () => {
    await upsertUser("demo", "hash");
    await upsertUser("admin", "hash");
    const demoId = await userId("demo");
    await db.execute(sql`INSERT INTO reports (submission_id, form_number, form_data, customer_email,
      inspector_signature, customer_signature, pdf, email_status, created_by)
      VALUES (gen_random_uuid(), 700, '{}', 'x@example.com', decode('00', 'hex'),
        decode('00', 'hex'), decode('00', 'hex'), 'sent', ${demoId})`);

    expect(await removeUser("demo", "admin")).toBe(true);
    expect(await userId("demo")).toBeUndefined();
    const [report] = await db.select().from(reports);
    expect(report.createdBy).toBe(await userId("admin"));
  });

  it("does nothing when the user does not exist", async () => {
    await upsertUser("admin", "hash");
    expect(await removeUser("ghost", "admin")).toBe(false);
  });

  it("refuses to remove the user when the reports have nowhere to go", async () => {
    await upsertUser("demo", "hash");
    await expect(removeUser("demo", "nobody")).rejects.toThrow("user not found");
    await expect(removeUser("demo", "demo")).rejects.toThrow("user not found");
    expect(await userId("demo")).toBeDefined();
  });
});

describe("deleteReportsCreatedBefore", () => {
  it("deletes only the reports created before the cutoff", async () => {
    await upsertUser("admin", "hash");
    const [admin] = await db.select().from(users);
    for (const [n, age] of [
      [801, "2 days"],
      [802, "1 hour"],
      [803, "0 seconds"],
    ] as const) {
      await db.execute(sql`INSERT INTO reports (submission_id, form_number, form_data, customer_email,
        inspector_signature, customer_signature, pdf, email_status, created_by, created_at)
        VALUES (gen_random_uuid(), ${n}, '{}', 'x@example.com', decode('00', 'hex'),
          decode('00', 'hex'), decode('00', 'hex'), 'sent', ${admin.id}, now() - ${age}::interval)`);
    }
    const cutoff = new Date(Date.now() - 30 * 60 * 1000); // 30 minutes ago
    expect(await deleteReportsCreatedBefore(cutoff)).toBe(2);
    const left = await db.select({ n: reports.formNumber }).from(reports);
    expect(left.map((r) => r.n)).toEqual([803]);
  });
});
