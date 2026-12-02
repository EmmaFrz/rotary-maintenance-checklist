import { z } from "zod";
import { apiHandler, getSession, notFound, unauthorized } from "@/lib/api";
import { getRecentReportPdf } from "@/lib/db/queries";
import { pdfFileName } from "@/lib/pdf/generate";

export const runtime = "nodejs";

/** GET /api/reports/[id]/pdf — the exact PDF that was emailed. */
export const GET = apiHandler(async (request, ctx: RouteContext<"/api/reports/[id]/pdf">) => {
  if (!(await getSession(request))) return unauthorized();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return notFound();

  const report = await getRecentReportPdf(id);
  if (!report) return notFound();
  return new Response(new Uint8Array(report.pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${pdfFileName(report.formNumber)}"`,
      "Content-Length": String(report.pdf.length),
      "Cache-Control": "private, no-store",
    },
  });
});
