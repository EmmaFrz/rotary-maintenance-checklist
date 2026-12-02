import { eq, max, sql } from "drizzle-orm";
import { db } from "./client";
import { reports, users, type NewReport } from "./schema";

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

const summaryColumns = {
  id: reports.id,
  formNumber: reports.formNumber,
  emailStatus: reports.emailStatus,
};

export async function findReportBySubmissionId(submissionId: string) {
  const [found] = await db
    .select(summaryColumns)
    .from(reports)
    .where(eq(reports.submissionId, submissionId));
  return found ?? null;
}

/** Takes the next form number from report_number_seq (SPEC 9). */
export async function nextFormNumber(): Promise<number> {
  const result = await db.execute<{ n: string }>(sql`SELECT nextval('report_number_seq') AS n`);
  return Number(result.rows[0].n);
}

/** Inserts the report, or returns null if its submissionId already exists. */
export async function insertReport(report: NewReport) {
  const [inserted] = await db
    .insert(reports)
    .values(report)
    .onConflictDoNothing({ target: reports.submissionId })
    .returning(summaryColumns);
  return inserted ?? null;
}

/**
 * Stores the result of a delivery attempt. email_status reflects the last attempt;
 * send_count and the sent dates only count successful ones (SPEC 13).
 */
export async function recordEmailResult(id: string, error: string | null) {
  const [updated] = await db
    .update(reports)
    .set(
      error === null
        ? {
            emailStatus: "sent",
            emailError: null,
            sendCount: sql`${reports.sendCount} + 1`,
            firstSentAt: sql`coalesce(${reports.firstSentAt}, now())`,
            lastSentAt: sql`now()`,
          }
        : { emailStatus: "failed", emailError: error },
    )
    .where(eq(reports.id, id))
    .returning({
      emailStatus: reports.emailStatus,
      emailError: reports.emailError,
      sendCount: reports.sendCount,
      lastSentAt: reports.lastSentAt,
    });
  return updated;
}
