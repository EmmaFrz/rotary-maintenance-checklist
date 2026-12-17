import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgSequence,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { FormData } from "@/lib/form-schema";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const reportNumberSeq = pgSequence("report_number_seq", { startWith: 1 });

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  failedLoginCount: integer("failed_login_count").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    submissionId: uuid("submission_id").notNull().unique(),
    formNumber: bigint("form_number", { mode: "number" }).notNull().unique(),
    formData: jsonb("form_data").$type<FormData>().notNull(), // validated with formDataSchema
    customerEmail: text("customer_email").notNull(),
    inspectorSignature: bytea("inspector_signature").notNull(),
    customerSignature: bytea("customer_signature").notNull(),
    pdf: bytea("pdf").notNull(),
    emailStatus: text("email_status", { enum: ["pending", "sent", "failed"] }).notNull(),
    emailError: text("email_error"),
    sendCount: integer("send_count").notNull().default(0),
    firstSentAt: timestamp("first_sent_at", { withTimezone: true }),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("reports_email_status_check", sql`${t.emailStatus} IN ('pending','sent','failed')`),
    index("reports_created_at_idx").on(t.createdAt),
  ],
);

/**
 * A report saved to finish later (no signatures, no form number yet). Its id is the
 * submissionId the report will use, so submitting the report deletes the draft.
 */
export const drafts = pgTable("drafts", {
  id: uuid("id").primaryKey(),
  formData: jsonb("form_data").$type<FormData>().notNull(), // validated with draftSchema
  customerEmail: text("customer_email").notNull(),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type Report = typeof reports.$inferSelect;
export type NewReport = typeof reports.$inferInsert;
