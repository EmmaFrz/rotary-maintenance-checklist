import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { drafts, reports, users } from "@/lib/db/schema";
import { validFormData } from "../fixtures/report";
import { signaturePng } from "../fixtures/pdf-samples";

export const toDataUrl = (png: Uint8Array) =>
  `data:image/png;base64,${Buffer.from(png).toString("base64")}`;

/** Empties the tables and creates the app user; returns a valid session cookie header. */
export async function resetDbWithUser() {
  await db.delete(drafts);
  await db.delete(reports);
  await db.delete(users);
  const [user] = await db.insert(users).values({ username: "tech", passwordHash: "x" }).returning();
  const token = await createSessionToken({ userId: user.id, username: user.username });
  return { user, cookie: `${SESSION_COOKIE}=${token}` };
}

export function reportBody(overrides: Record<string, unknown> = {}) {
  return {
    submissionId: crypto.randomUUID(),
    formData: validFormData({ customerName: "Acme Corp", inspectedBy: "John Smith" }),
    customerEmail: "customer@example.com",
    inspectorSignature: toDataUrl(signaturePng()),
    customerSignature: toDataUrl(signaturePng(400, 150, 1)),
    ...overrides,
  };
}
