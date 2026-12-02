import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { hashPassword } from "@/lib/auth/password";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";
import { db, pool } from "@/lib/db/client";
import { upsertUser } from "@/lib/db/queries";
import { reports, users } from "@/lib/db/schema";
import { apiRequest } from "./helpers";

const ctx = { params: Promise.resolve({}) };
const attempt = (username: string, password: string, headers?: Record<string, string>) =>
  login(
    apiRequest("/api/auth/login", { method: "POST", body: { username, password }, headers }),
    ctx,
  );

beforeEach(async () => {
  await db.delete(reports);
  await db.delete(users);
  await upsertUser("tech", await hashPassword("right-pass"));
});

afterAll(async () => {
  await db.delete(users);
  await pool.end();
});

describe("POST /api/auth/login", () => {
  it("sets an httpOnly session cookie on success", async () => {
    const res = await attempt("tech", "right-pass");
    expect(res.status).toBe(204);
    const setCookie = res.headers.get("set-cookie")!;
    expect(setCookie).toMatch(/^session=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=lax/i);
    expect(setCookie).toMatch(/Path=\//);
    const token = setCookie.split(";")[0].slice(`${SESSION_COOKIE}=`.length);
    expect(await verifySessionToken(token)).toMatchObject({ username: "tech" });
  });

  it("returns the same generic 401 for a wrong password or unknown user", async () => {
    for (const res of [await attempt("tech", "nope"), await attempt("ghost", "right-pass")]) {
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Invalid username or password." });
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("locks the user for 15 minutes after 5 consecutive failures", async () => {
    for (let i = 0; i < 5; i++) expect((await attempt("tech", "nope")).status).toBe(401);
    const res = await attempt("tech", "right-pass");
    expect(res.status).toBe(429);
    expect(res.headers.get("set-cookie")).toBeNull();
    const [user] = await db.select().from(users).where(eq(users.username, "tech"));
    const minutes = (user.lockedUntil!.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15.05); // DB and host clocks may differ by a few ms
  });

  it("unlocks once the lock expires", async () => {
    for (let i = 0; i < 5; i++) await attempt("tech", "nope");
    await db.update(users).set({ lockedUntil: new Date(Date.now() - 1000) });
    expect((await attempt("tech", "right-pass")).status).toBe(204);
  });

  it("a correct login resets the failure counter", async () => {
    for (let i = 0; i < 4; i++) await attempt("tech", "nope");
    expect((await attempt("tech", "right-pass")).status).toBe(204);
    for (let i = 0; i < 4; i++) await attempt("tech", "nope");
    expect((await attempt("tech", "right-pass")).status).toBe(204);
  });

  it("rejects requests from another origin", async () => {
    expect((await attempt("tech", "right-pass", { origin: "https://evil.example" })).status).toBe(
      403,
    );
  });

  it("returns 401 for a malformed body", async () => {
    const res = await login(apiRequest("/api/auth/login", { method: "POST", body: "x" }), ctx);
    expect(res.status).toBe(401);
  });
});

describe("POST /api/auth/logout", () => {
  it("clears the session cookie", async () => {
    const res = await logout(apiRequest("/api/auth/logout", { method: "POST" }), ctx);
    expect(res.status).toBe(204);
    expect(res.headers.get("set-cookie")).toMatch(/^session=;.*Max-Age=0/i);
  });
});
