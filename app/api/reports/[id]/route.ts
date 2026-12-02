import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, getSession, notFound, pngDataUrl, unauthorized } from "@/lib/api";
import { getRecentReport } from "@/lib/db/queries";

export const runtime = "nodejs";

/** GET /api/reports/[id] — one report of the last 90 days, with both signatures. */
export const GET = apiHandler(async (request, ctx: RouteContext<"/api/reports/[id]">) => {
  if (!(await getSession(request))) return unauthorized();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return notFound();

  const report = await getRecentReport(id);
  if (!report) return notFound();
  return NextResponse.json({
    ...report,
    inspectorSignature: pngDataUrl(report.inspectorSignature),
    customerSignature: pngDataUrl(report.customerSignature),
  });
});
