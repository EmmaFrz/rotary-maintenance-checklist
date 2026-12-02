import { NextResponse } from "next/server";
import { apiHandler, forbidden, isSameOrigin } from "@/lib/api";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

export const runtime = "nodejs";

export const POST = apiHandler(async (request) => {
  if (!isSameOrigin(request)) return forbidden();
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  return response;
});
