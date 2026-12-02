import { COMPANY_CITY, COMPANY_NAME, COMPANY_PHONE } from "@/lib/business-rules";
import { formatDateUS } from "@/lib/dates";

// Subject and body of the report email (SPEC 11). PROVISIONAL (P6): pending client approval.

export interface ReportEmailData {
  formNumber: number;
  customerName: string;
  inspectionDate: string; // YYYY-MM-DD
  brandModel: string;
  serialNo: string;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function buildReportEmail(data: ReportEmailData) {
  const subject = `Maintenance Checklist #${data.formNumber} – ${data.customerName}`;
  const date = formatDateUS(data.inspectionDate);

  const text = [
    "Hello,",
    "",
    `Please find attached the maintenance checklist for the inspection performed on ${date}`,
    `(${data.brandModel}, S/N ${data.serialNo}).`,
    "",
    `If you have any questions, reply to this email or call us at ${COMPANY_PHONE}.`,
    "",
    "Thank you,",
    COMPANY_NAME,
    COMPANY_CITY,
  ].join("\n");

  const html = `<p>Hello,</p>
<p>Please find attached the maintenance checklist for the inspection performed on ${date}
(${escapeHtml(data.brandModel)}, S/N ${escapeHtml(data.serialNo)}).</p>
<p>If you have any questions, reply to this email or call us at ${COMPANY_PHONE}.</p>
<p>Thank you,<br>${escapeHtml(COMPANY_NAME)}<br>${COMPANY_CITY}</p>`;

  return { subject, text, html };
}
