import { SignJWT, jwtVerify } from "jose";
import { SESSION_HOURS } from "@/lib/business-rules";
import { env } from "@/lib/env";

export const SESSION_COOKIE = "session";
const SESSION_SECONDS = SESSION_HOURS * 60 * 60;

const key = () => new TextEncoder().encode(env.SESSION_SECRET);

export interface Session {
  userId: string;
  username: string;
}

/** Signs a session JWT that expires SESSION_HOURS after login (absolute, never renewed). */
export function createSessionToken(session: Session, now = new Date()): Promise<string> {
  const iat = Math.floor(now.getTime() / 1000);
  return new SignJWT({ username: session.username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.userId)
    .setIssuedAt(iat)
    .setExpirationTime(iat + SESSION_SECONDS)
    .sign(key());
}

/** Returns the session, or null if the token is missing, expired or tampered with. */
export async function verifySessionToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.username !== "string") return null;
    return { userId: payload.sub, username: payload.username };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  // Browsers reject Secure cookies on http://localhost in some engines (WebKit); production is HTTPS.
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: SESSION_SECONDS,
} as const;
