import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getRedirectUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config, proxy } from "@/proxy";
import { SESSION_COOKIE, createSessionToken } from "@/lib/auth/session";
import { apiFetch } from "@/lib/api-client";

const BASE = "http://localhost:3000";
const session = { userId: "8c7e0f4e-1a52-4f2c-9b39-3d1f0a6b2c11", username: "tech" };

const API_ROUTES: [string, string][] = [
  ["POST", "/api/auth/logout"],
  ["GET", "/api/reports"],
  ["POST", "/api/reports"],
  ["GET", "/api/reports/0b7f7c2e-8f5e-4b8a-9d4a-1c2b3d4e5f60"],
  ["GET", "/api/reports/0b7f7c2e-8f5e-4b8a-9d4a-1c2b3d4e5f60/pdf"],
  ["POST", "/api/reports/0b7f7c2e-8f5e-4b8a-9d4a-1c2b3d4e5f60/resend"],
];

const request = (method: string, path: string, cookie?: string) =>
  new NextRequest(`${BASE}${path}`, { method, headers: cookie ? { cookie } : {} });

describe("proxy", () => {
  it.each(API_ROUTES)("answers 401 to %s %s without a session", async (method, path) => {
    const res = await proxy(request(method, path));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it.each(API_ROUTES)("lets %s %s through with a valid session", async (method, path) => {
    const cookie = `${SESSION_COOKIE}=${await createSessionToken(session)}`;
    const res = await proxy(request(method, path, cookie));
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("treats an expired session as no session", async () => {
    const old = await createSessionToken(session, new Date(Date.now() - 25 * 3600 * 1000));
    expect((await proxy(request("GET", "/api/reports", `${SESSION_COOKIE}=${old}`))).status).toBe(
      401,
    );
  });

  it("redirects pages to /login with next", async () => {
    const res = await proxy(request("GET", "/reports/new?x=1"));
    expect(getRedirectUrl(res)).toBe(`${BASE}/login?next=%2Freports%2Fnew%3Fx%3D1`);
  });

  it.each(["/login", "/api/auth/login", "/api/cron/purge"])("leaves %s public", async (path) => {
    expect((await proxy(request("GET", path))).headers.get("x-middleware-next")).toBe("1");
  });

  it("does not run for static assets", () => {
    const nextConfig = {};
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url: "/_next/static/a.js" })).toBe(
      false,
    );
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url: "/logo.png" })).toBe(false);
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url: "/reports/xpng" })).toBe(true);
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url: "/reports/new" })).toBe(true);
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url: "/api/reports" })).toBe(true);
  });
});

describe("apiFetch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("redirects to the login page with next on 401", async () => {
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { pathname: "/reports/new", search: "", assign } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    void apiFetch("/api/reports");
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith("/login?next=%2Freports%2Fnew"));
  });

  it("returns other responses unchanged", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("ok", { status: 200 })));
    expect((await apiFetch("/api/reports")).status).toBe(200);
  });
});
