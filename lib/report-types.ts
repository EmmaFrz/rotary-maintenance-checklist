import type { FormData } from "@/lib/form-schema";

/** A report as returned by GET /api/reports (JSON: dates are ISO strings). */
export interface ReportListItem {
  id: string;
  formNumber: number;
  formData: FormData;
  customerEmail: string;
  emailStatus: "pending" | "sent" | "failed";
  emailError: string | null;
  sendCount: number;
  firstSentAt: string | null;
  lastSentAt: string | null;
  createdAt: string;
}

/** GET /api/reports/[id] adds both signatures as PNG data URLs. */
export interface ReportDetail extends ReportListItem {
  inspectorSignature: string;
  customerSignature: string;
}
