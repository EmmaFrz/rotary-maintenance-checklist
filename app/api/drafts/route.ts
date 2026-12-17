import { NextResponse } from "next/server";
import { apiHandler, getSession, unauthorized } from "@/lib/api";
import { listRecentDrafts } from "@/lib/db/queries";

export const runtime = "nodejs";

/** GET /api/drafts — drafts saved in the last 90 days, most recently saved first. */
export const GET = apiHandler(async (request) => {
  if (!(await getSession(request))) return unauthorized();
  return NextResponse.json(await listRecentDrafts());
});
