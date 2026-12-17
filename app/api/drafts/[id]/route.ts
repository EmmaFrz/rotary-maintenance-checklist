import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, forbidden, getSession, isSameOrigin, notFound, unauthorized } from "@/lib/api";
import { deleteDraft, getRecentDraft, upsertDraft } from "@/lib/db/queries";
import { draftSchema } from "@/lib/form-schema";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 64 * 1024;

type Ctx = RouteContext<"/api/drafts/[id]">;

/** The draft id from the URL: the report's submissionId, a UUID v4. */
async function draftId(ctx: Ctx) {
  const { id } = await ctx.params;
  return z.uuidv4().safeParse(id).success ? id : null;
}

/** GET /api/drafts/[id] — one draft, to continue it. */
export const GET = apiHandler(async (request, ctx: Ctx) => {
  if (!(await getSession(request))) return unauthorized();
  const id = await draftId(ctx);
  const draft = id && (await getRecentDraft(id));
  return draft ? NextResponse.json(draft) : notFound();
});

/** PUT /api/drafts/[id] — create or replace the draft; 409 if the report was already sent. */
export const PUT = apiHandler(async (request, ctx: Ctx) => {
  if (!isSameOrigin(request)) return forbidden();
  const session = await getSession(request);
  if (!session) return unauthorized();
  const id = await draftId(ctx);
  if (!id) return notFound();

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Draft is too large" }, { status: 413 });
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ errors: { body: "Invalid JSON" } }, { status: 400 });
  }
  const parsed = draftSchema.safeParse(json);
  if (!parsed.success) {
    const errors = Object.fromEntries(
      parsed.error.issues.map((issue) => [issue.path.join("."), issue.message]),
    );
    return NextResponse.json({ errors }, { status: 400 });
  }

  const saved = await upsertDraft(id, parsed.data, session.userId);
  if (!saved) return NextResponse.json({ error: "Report already submitted" }, { status: 409 });
  return NextResponse.json(saved);
});

/** DELETE /api/drafts/[id] — discard the draft. */
export const DELETE = apiHandler(async (request, ctx: Ctx) => {
  if (!isSameOrigin(request)) return forbidden();
  if (!(await getSession(request))) return unauthorized();
  const id = await draftId(ctx);
  if (!id || !(await deleteDraft(id))) return notFound();
  return new NextResponse(null, { status: 204 });
});
