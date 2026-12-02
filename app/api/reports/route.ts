import { NextResponse } from "next/server";
import { apiHandler, forbidden, getSession, isSameOrigin, unauthorized } from "@/lib/api";
import {
  findReportBySubmissionId,
  insertReport,
  listRecentReports,
  nextFormNumber,
  recordEmailResult,
} from "@/lib/db/queries";
import { describeEmailError, sendReportEmail } from "@/lib/email/send";
import { decodeSignature, submitReportSchema } from "@/lib/form-schema";
import { generateReportPdf } from "@/lib/pdf/generate";

export const runtime = "nodejs";
export const maxDuration = 30; // PDF + SMTP (20 s timeout)

const MAX_BODY_BYTES = 2 * 1024 * 1024;

/** GET /api/reports — reports of the last 90 days, highest number first, without signatures or PDF. */
export const GET = apiHandler(async (request) => {
  if (!(await getSession(request))) return unauthorized();
  return NextResponse.json(await listRecentReports());
});

/** POST /api/reports — validate, save and email a signed report (SPEC 5.8). */
export const POST = apiHandler(async (request) => {
  if (!isSameOrigin(request)) return forbidden();
  const session = await getSession(request);
  if (!session) return unauthorized();

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Report is too large" }, { status: 413 });
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Report is too large" }, { status: 413 });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ errors: { body: "Invalid JSON" } }, { status: 400 });
  }
  const parsed = submitReportSchema.safeParse(json);
  if (!parsed.success) {
    const errors = Object.fromEntries(
      parsed.error.issues.map((issue) => [issue.path.join("."), issue.message]),
    );
    return NextResponse.json({ errors }, { status: 400 });
  }
  const input = parsed.data;

  // Same submissionId again (double tap, retry): return it without sending again.
  const existing = await findReportBySubmissionId(input.submissionId);
  if (existing) return NextResponse.json(existing, { status: 200 });

  const formNumber = await nextFormNumber();
  const inspectorSignature = decodeSignature(input.inspectorSignature)!;
  const customerSignature = decodeSignature(input.customerSignature)!;
  const pdf = await generateReportPdf({
    formNumber,
    formData: input.formData,
    inspectorSignature,
    customerSignature,
  });

  const saved = await insertReport({
    submissionId: input.submissionId,
    formNumber,
    formData: input.formData,
    customerEmail: input.customerEmail,
    inspectorSignature: Buffer.from(inspectorSignature),
    customerSignature: Buffer.from(customerSignature),
    pdf: Buffer.from(pdf),
    emailStatus: "pending",
    createdBy: session.userId,
  });
  if (!saved) {
    // A concurrent request with the same submissionId won the insert.
    return NextResponse.json(await findReportBySubmissionId(input.submissionId), { status: 200 });
  }

  let emailError: string | null = null;
  try {
    await sendReportEmail({
      formNumber,
      formData: input.formData,
      customerEmail: input.customerEmail,
      pdf,
    });
  } catch (error) {
    emailError = describeEmailError(error);
  }
  const { emailStatus } = await recordEmailResult(saved.id, emailError);
  console.info(`Report ${saved.id} #${formNumber} saved, email ${emailStatus}`);

  return NextResponse.json({ id: saved.id, formNumber, emailStatus }, { status: 201 });
});
