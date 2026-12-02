import { describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { createSessionToken, verifySessionToken } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

const session = { userId: "8c7e0f4e-1a52-4f2c-9b39-3d1f0a6b2c11", username: "tech" };

describe("session tokens", () => {
  it("accepts a valid token", async () => {
    const token = await createSessionToken(session);
    expect(await verifySessionToken(token)).toEqual(session);
  });

  it("rejects a token older than 24 hours", async () => {
    const loginTime = new Date(Date.now() - 24 * 60 * 60 * 1000 - 1000);
    const token = await createSessionToken(session, loginTime);
    expect(await verifySessionToken(token)).toBeNull();
  });

  it("is still valid just before 24 hours", async () => {
    const loginTime = new Date(Date.now() - 23 * 60 * 60 * 1000);
    expect(await verifySessionToken(await createSessionToken(session, loginTime))).toEqual(session);
  });

  it("rejects a tampered token", async () => {
    const token = await createSessionToken(session);
    const [header, payload, signature] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ ...JSON.parse(Buffer.from(payload, "base64url").toString()), sub: "other" }),
    ).toString("base64url");
    expect(await verifySessionToken(`${header}.${forged}.${signature}`)).toBeNull();
  });

  it("rejects a token signed with another secret", async () => {
    const token = await new SignJWT({ username: "tech" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(session.userId)
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("another-secret-that-is-long-enough-123"));
    expect(await verifySessionToken(token)).toBeNull();
  });

  it("rejects missing or garbage tokens", async () => {
    expect(await verifySessionToken(undefined)).toBeNull();
    expect(await verifySessionToken("not-a-jwt")).toBeNull();
  });
});

describe("passwords", () => {
  it("hashes with bcrypt cost 12 and verifies", async () => {
    const hash = await hashPassword("correct horse");
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword("correct horse", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });
});
