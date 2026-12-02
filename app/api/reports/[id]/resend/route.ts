import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, forbidden, getSession, isSameOrigin, notFound, unauthorized } from "@/lib/api";
import { getRecentReportPdf, recordEmailResult } from "@/lib/db/queries";
import { describeEmailError, sendReportEmail } from "@/lib/email/send";

export const runtime = "nodejs";
export const maxDuration = 30; // SMTP timeout is 20 s

/** POST /api/reports/[id]/resend — the same stored PDF to the same recipients (SPEC 11). */
export const POST = apiHandler(async (request, ctx: RouteContext<"/api/reports/[id]/resend">) => {
  if (!isSameOrigin(request)) return forbidden();
  if (!(await getSession(request))) return unauthorized();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return notFound();

  const report = await getRecentReportPdf(id);
  if (!report) return notFound();

  let emailError: string | null = null;
  try {
    await sendReportEmail(report);
  } catch (error) {
    emailError = describeEmailError(error);
  }
  const result = await recordEmailResult(report.id, emailError);
  console.info(`Report ${report.id} #${report.formNumber} resent, email ${result.emailStatus}`);
  return NextResponse.json(result);
});
