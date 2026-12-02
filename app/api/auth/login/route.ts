import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { apiHandler, forbidden, isSameOrigin } from "@/lib/api";
import { verifyPassword } from "@/lib/auth/password";
import { isLocked, recordFailedLogin, resetLoginFailures } from "@/lib/auth/rate-limit";
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

export const runtime = "nodejs";

const bodySchema = z.object({ username: z.string(), password: z.string() });

const invalid = () =>
  NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
const locked = () =>
  NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429 });

export const POST = apiHandler(async (request) => {
  if (!isSameOrigin(request)) return forbidden();

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return invalid();

  const [user] = await db.select().from(users).where(eq(users.username, body.data.username.trim()));
  if (!user) return invalid();
  if (isLocked(user)) return locked();

  if (!(await verifyPassword(body.data.password, user.passwordHash))) {
    await recordFailedLogin(user.id);
    return invalid();
  }

  await resetLoginFailures(user.id);
  const token = await createSessionToken({ userId: user.id, username: user.username });
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return response;
});
