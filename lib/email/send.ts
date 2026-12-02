import nodemailer from "nodemailer";
import { env } from "@/lib/env";
import type { FormData } from "@/lib/form-schema";
import { pdfFileName } from "@/lib/pdf/generate";
import { buildReportEmail } from "./template";

// Every report email goes through sendReportEmail(), so the delivery method (SMTP today;
// Microsoft Graph or a sending service later) can change without touching the rest (SPEC 11).

export interface ReportForEmail {
  formNumber: number;
  formData: Pick<FormData, "customerName" | "inspectionDate" | "brandModel" | "serialNo">;
  customerEmail: string;
  /** The exact PDF stored with the report. */
  pdf: Uint8Array;
}

const SMTP_TIMEOUT_MS = 20_000;

const transport = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_SECURE,
  auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  connectionTimeout: SMTP_TIMEOUT_MS,
  greetingTimeout: SMTP_TIMEOUT_MS,
  socketTimeout: SMTP_TIMEOUT_MS,
});

/** Sends the report to the customer with a copy to the company. Throws if delivery fails. */
export async function sendReportEmail(report: ReportForEmail): Promise<void> {
  const { subject, text, html } = buildReportEmail({
    formNumber: report.formNumber,
    customerName: report.formData.customerName,
    inspectionDate: report.formData.inspectionDate,
    brandModel: report.formData.brandModel,
    serialNo: report.formData.serialNo,
  });

  await transport.sendMail({
    from: env.MAIL_FROM,
    to: report.customerEmail,
    cc: env.COMPANY_EMAIL, // PROVISIONAL (D7): copy in Cc
    replyTo: env.COMPANY_EMAIL,
    subject,
    text,
    html,
    attachments: [
      {
        filename: pdfFileName(report.formNumber),
        content: Buffer.from(report.pdf),
        contentType: "application/pdf",
      },
    ],
  });
}

/** Short technical summary of a delivery error for email_error, without personal data. */
export function describeEmailError(error: unknown): string {
  const e = error as { code?: string; responseCode?: number; command?: string };
  const parts = [e?.code, e?.responseCode && `SMTP ${e.responseCode}`, e?.command].filter(Boolean);
  return (parts.length > 0 ? parts.join(" ") : "Unknown error").slice(0, 200);
}
