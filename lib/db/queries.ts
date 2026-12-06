import { and, desc, eq, gte, lt, max, sql } from "drizzle-orm";
import { RETENTION_DAYS } from "@/lib/business-rules";
import { db } from "./client";
import { reports, users, type NewReport } from "./schema";

const retentionCutoff = sql`now() - make_interval(days => ${RETENTION_DAYS})`;

/** Reports older than RETENTION_DAYS are never shown, even if the purge did not run (SPEC 12). */
const withinRetention = gte(reports.createdAt, retentionCutoff);

/** Deletes whole reports (data, signatures, PDF) older than RETENTION_DAYS. */
export async function purgeExpiredReports(): Promise<number> {
  const deleted = await db
    .delete(reports)
    .where(lt(reports.createdAt, retentionCutoff))
    .returning({ id: reports.id });
  return deleted.length;
}

/** Columns of the Dashboard list: no signatures and no PDF (SPEC 14). */
const listColumns = {
  id: reports.id,
  formNumber: reports.formNumber,
  formData: reports.formData,
  customerEmail: reports.customerEmail,
  emailStatus: reports.emailStatus,
  emailError: reports.emailError,
  sendCount: reports.sendCount,
  firstSentAt: reports.firstSentAt,
  lastSentAt: reports.lastSentAt,
  createdAt: reports.createdAt,
};

export async function listRecentReports() {
  return db
    .select(listColumns)
    .from(reports)
    .where(withinRetention)
    .orderBy(desc(reports.formNumber));
}

export async function getRecentReport(id: string) {
  const [found] = await db
    .select({
      ...listColumns,
      inspectorSignature: reports.inspectorSignature,
      customerSignature: reports.customerSignature,
    })
    .from(reports)
    .where(and(eq(reports.id, id), withinRetention));
  return found ?? null;
}

/** The stored PDF and what is needed to email it again; never regenerated (SPEC 10.1). */
export async function getRecentReportPdf(id: string) {
  const [found] = await db
    .select({
      id: reports.id,
      formNumber: reports.formNumber,
      formData: reports.formData,
      customerEmail: reports.customerEmail,
      pdf: reports.pdf,
    })
    .from(reports)
    .where(and(eq(reports.id, id), withinRetention));
  return found ?? null;
}

/** Deletes every report created before `cutoff` (e.g. test data before go-live). */
export async function deleteReportsCreatedBefore(cutoff: Date): Promise<number> {
  const deleted = await db
    .delete(reports)
    .where(lt(reports.createdAt, cutoff))
    .returning({ id: reports.id });
  return deleted.length;
}

/**
 * Deletes a user, first moving its reports to `reassignTo` (reports must keep a creator).
 * Returns false if the user does not exist.
 */
export async function removeUser(username: string, reassignTo: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(users).where(eq(users.username, username));
    if (!user) return false;
    const [target] = await tx.select().from(users).where(eq(users.username, reassignTo));
    if (!target || target.id === user.id) {
      throw new Error(`Cannot reassign reports to "${reassignTo}": user not found.`);
    }
    await tx.update(reports).set({ createdBy: target.id }).where(eq(reports.createdBy, user.id));
    await tx.delete(users).where(eq(users.id, user.id));
    return true;
  });
}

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
