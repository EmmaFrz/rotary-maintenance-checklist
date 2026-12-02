import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { apiHandler, unauthorized } from "@/lib/api";
import { purgeExpiredReports } from "@/lib/db/queries";
import { env } from "@/lib/env";

export const runtime = "nodejs";

function hasCronSecret(request: NextRequest): boolean {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** GET /api/cron/purge — daily Vercel Cron job deleting reports older than 90 days (SPEC 12). */
export const GET = apiHandler(async (request) => {
  if (!hasCronSecret(request)) return unauthorized();
  const deleted = await purgeExpiredReports();
  console.info(`Purge: deleted ${deleted} reports older than the retention period`);
  return NextResponse.json({ deleted });
});
