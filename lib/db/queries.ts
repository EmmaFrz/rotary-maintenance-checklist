import { max, sql } from "drizzle-orm";
import { db } from "./client";
import { reports, users } from "./schema";

/** Creates the user, or replaces its password and clears any login lock. */
export async function upsertUser(username: string, passwordHash: string) {
  await db
    .insert(users)
    .values({ username, passwordHash })
    .onConflictDoUpdate({
      target: users.username,
      set: { passwordHash, failedLoginCount: 0, lockedUntil: null, updatedAt: sql`now()` },
    });
}

/** Makes the next report receive form number `n`. */
export async function setNextFormNumber(n: number) {
  const [{ highest }] = await db.select({ highest: max(reports.formNumber) }).from(reports);
  if (highest !== null && n <= highest) {
    throw new Error(`Form number ${n} is already used; it must be greater than ${highest}.`);
  }
  await db.execute(sql`SELECT setval('report_number_seq', ${n}, false)`);
}
