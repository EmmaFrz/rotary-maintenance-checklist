import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "@/lib/db/client";
import { reports, users } from "@/lib/db/schema";
import { setNextFormNumber, upsertUser } from "@/lib/db/queries";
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
