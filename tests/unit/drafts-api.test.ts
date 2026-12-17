import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { GET as listDrafts } from "@/app/api/drafts/route";
import { DELETE, GET, PUT } from "@/app/api/drafts/[id]/route";
import { POST as submitReport } from "@/app/api/reports/route";
import { GET as purge } from "@/app/api/cron/purge/route";
import { db, pool } from "@/lib/db/client";
import { drafts, reports, users } from "@/lib/db/schema";
import { removeUser, setNextFormNumber } from "@/lib/db/queries";
import { FORM_FIELDS, type FormData } from "@/lib/form-schema";
import { clearMailbox } from "../fixtures/mailpit";
import { apiRequest } from "./helpers";
import { reportBody, resetDbWithUser } from "./report-helpers";

let cookie: string;
const noParams = { params: Promise.resolve({}) };
const idParams = (id: string) => ({ params: Promise.resolve({ id }) });

function emptyFormData(overrides: Partial<FormData> = {}): FormData {
  return { ...(Object.fromEntries(FORM_FIELDS.map((f) => [f.id, ""])) as FormData), ...overrides };
}

const put = (id: string, body: unknown, extra: { cookie?: string; origin?: string } = {}) =>
  PUT(
    apiRequest(`/api/drafts/${id}`, {
      method: "PUT",
      body,
      cookie: extra.cookie ?? cookie,
      headers: extra.origin ? { origin: extra.origin } : {},
    }),
    idParams(id),
  );
const get = (id: string) => GET(apiRequest(`/api/drafts/${id}`, { cookie }), idParams(id));
const del = (id: string) =>
  DELETE(apiRequest(`/api/drafts/${id}`, { method: "DELETE", cookie }), idParams(id));
const list = async () => (await listDrafts(apiRequest("/api/drafts", { cookie }), noParams)).json();

beforeEach(async () => {
  ({ cookie } = await resetDbWithUser());
  await setNextFormNumber(1000);
});

afterAll(async () => {
  await db.delete(drafts);
  await db.delete(reports);
  await pool.end();
});

describe("drafts API", () => {
  it("saves an incomplete draft, updates it and returns it", async () => {
    const id = crypto.randomUUID();
    const first = await put(id, {
      formData: emptyFormData({ customerName: "Acme" }),
      customerEmail: "",
    });
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ id, customerEmail: "" });

    const second = await put(id, {
      formData: emptyFormData({ customerName: "Acme", serialNo: "SN-1" }),
      customerEmail: "c@example.com",
    });
    expect(second.status).toBe(200);

    const res = await get(id);
    expect(res.status).toBe(200);
    const draft = await res.json();
    expect(draft.formData).toMatchObject({ customerName: "Acme", serialNo: "SN-1", comments: "" });
    expect(draft.customerEmail).toBe("c@example.com");
    expect(await db.select().from(drafts)).toHaveLength(1);
  });

  it("lists drafts, most recently saved first", async () => {
    const a = crypto.randomUUID();
    const b = crypto.randomUUID();
    await put(a, { formData: emptyFormData({ customerName: "A" }), customerEmail: "" });
    await put(b, { formData: emptyFormData({ customerName: "B" }), customerEmail: "" });
    await put(a, { formData: emptyFormData({ customerName: "A2" }), customerEmail: "" });
    const items = await list();
    expect(items.map((d: { id: string }) => d.id)).toEqual([a, b]);
  });

  it("rejects too long values and unknown ids", async () => {
    const id = crypto.randomUUID();
    const res = await put(id, {
      formData: emptyFormData({ customerName: "x".repeat(61) }),
      customerEmail: "",
    });
    expect(res.status).toBe(400);
    expect((await res.json()).errors).toHaveProperty("formData.customerName");
    expect((await put("not-a-uuid", { formData: emptyFormData(), customerEmail: "" })).status).toBe(
      404,
    );
    expect((await get(crypto.randomUUID())).status).toBe(404);
    expect(await db.select().from(drafts)).toHaveLength(0);
  });

  it("requires a session and the same origin", async () => {
    const id = crypto.randomUUID();
    const body = { formData: emptyFormData(), customerEmail: "" };
    expect((await put(id, body, { cookie: "" })).status).toBe(401);
    expect((await put(id, body, { origin: "https://evil.example" })).status).toBe(403);
    expect((await GET(apiRequest(`/api/drafts/${id}`), idParams(id))).status).toBe(401);
    expect((await listDrafts(apiRequest("/api/drafts"), noParams)).status).toBe(401);
  });

  it("deletes a draft", async () => {
    const id = crypto.randomUUID();
    await put(id, { formData: emptyFormData(), customerEmail: "" });
    expect((await del(id)).status).toBe(204);
    expect((await del(id)).status).toBe(404);
    expect(await list()).toEqual([]);
  });

  it("submitting the report deletes its draft, and the draft cannot come back", async () => {
    await clearMailbox();
    const body = reportBody();
    await put(body.submissionId, { formData: body.formData, customerEmail: "" });

    const res = await submitReport(
      apiRequest("/api/reports", { method: "POST", body, cookie }),
      noParams,
    );
    expect(res.status).toBe(201);
    expect(await list()).toEqual([]);

    const again = await put(body.submissionId, { formData: body.formData, customerEmail: "" });
    expect(again.status).toBe(409);
    expect(await list()).toEqual([]);
  });

  it("the daily purge deletes drafts not saved for 90 days", async () => {
    const old = crypto.randomUUID();
    const recent = crypto.randomUUID();
    await put(old, { formData: emptyFormData(), customerEmail: "" });
    await put(recent, { formData: emptyFormData(), customerEmail: "" });
    await db
      .update(drafts)
      .set({ updatedAt: sql`now() - interval '91 days'` })
      .where(eq(drafts.id, old));
    expect((await list()).map((d: { id: string }) => d.id)).toEqual([recent]);

    const res = await purge(
      apiRequest("/api/cron/purge", {
        headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      }),
      noParams,
    );
    expect(await res.json()).toEqual({ deleted: 0, deletedDrafts: 1 });
    expect((await db.select().from(drafts)).map((d) => d.id)).toEqual([recent]);
  });

  it("removing a user moves its drafts to the other user", async () => {
    const id = crypto.randomUUID();
    await put(id, { formData: emptyFormData(), customerEmail: "" });
    const [admin] = await db
      .insert(users)
      .values({ username: "admin", passwordHash: "x" })
      .returning();
    expect(await removeUser("tech", "admin")).toBe(true);
    const [draft] = await db.select().from(drafts);
    expect(draft.createdBy).toBe(admin.id);
  });
});
