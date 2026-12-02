import { describe, expect, it } from "vitest";
import { planReportPdf, type DrawOp } from "@/lib/pdf/generate";
import { PAGE } from "@/lib/pdf/layout";
import type { FormData } from "@/lib/form-schema";
import { SAMPLE_FORM, maxLengthForm, signaturePng } from "../fixtures/pdf-samples";

type Rect = { left: number; right: number; top: number; bottom: number };
type TextOp = Extract<DrawOp, { kind: "text" }>;
type ImageOp = Extract<DrawOp, { kind: "image" }>;

const signatures = {
  inspectorSignature: signaturePng(),
  customerSignature: signaturePng(500, 200),
};

/** Approximate glyph box of a text run (ascent 0.9 em, descent 0.25 em). */
function rectOf(op: DrawOp): Rect | null {
  if (op.kind === "text") {
    return {
      left: op.x,
      right: op.x + op.width,
      top: op.y - op.size * 0.9,
      bottom: op.y + op.size * 0.25,
    };
  }
  if (op.kind === "image")
    return { left: op.x, right: op.x + op.w, top: op.y, bottom: op.y + op.h };
  return null;
}

const overlaps = (a: Rect, b: Rect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const describeOp = (o: DrawOp) => (o.kind === "text" ? o.text : o.kind);

async function checkPlan(formData: FormData) {
  const { ops, truncated } = await planReportPdf({ formNumber: 9999999, formData, ...signatures });
  const drawn = ops.flatMap((op) => {
    const r = rectOf(op);
    return r ? [{ op, r }] : [];
  });

  for (const { op, r } of drawn) {
    expect(r.left).toBeGreaterThanOrEqual(0);
    expect(r.right).toBeLessThanOrEqual(PAGE.width);
    expect(r.top).toBeGreaterThanOrEqual(0);
    expect(r.bottom).toBeLessThanOrEqual(PAGE.height);
    if (op.kind === "text" && op.box) {
      expect(op.x, op.text).toBeGreaterThanOrEqual(op.box.x);
      expect(op.x + op.width, op.text).toBeLessThanOrEqual(op.box.x + op.box.w + 0.01);
    }
  }

  const collisions: string[] = [];
  for (let i = 0; i < drawn.length; i++) {
    for (let j = i + 1; j < drawn.length; j++) {
      if (overlaps(drawn[i].r, drawn[j].r)) {
        collisions.push(describeOp(drawn[i].op) + " / " + describeOp(drawn[j].op));
      }
    }
  }
  expect(collisions).toEqual([]);
  return { ops, truncated };
}

describe("PDF text fitting", () => {
  it("fits the sample report without overlaps", async () => {
    const { truncated } = await checkPlan(SAMPLE_FORM);
    expect(truncated).toEqual([]);
  });

  it("fits every field at its maximum length without overlaps or cuts", async () => {
    const { ops, truncated } = await checkPlan(maxLengthForm());
    expect(truncated).toEqual([]);
    const comments = ops.filter(
      (o): o is TextOp => o.kind === "text" && !!o.box && o.y >= 560 && o.y < 665,
    );
    expect(comments.length).toBeGreaterThan(0);
    expect(comments.length).toBeLessThanOrEqual(8);
    expect(comments[0].size).toBeGreaterThanOrEqual(8);
  });

  it("cuts impossible values with an ellipsis and stays inside the box", async () => {
    const { ops, truncated } = await checkPlan({ ...SAMPLE_FORM, customerName: "W".repeat(60) });
    expect(truncated).toEqual(["customerName"]);
    expect(ops.some((o) => o.kind === "text" && o.text.endsWith("…"))).toBe(true);
  });

  it("scales signatures into their box without distortion and writes the name below", async () => {
    const { ops } = await planReportPdf({ formNumber: 1, formData: SAMPLE_FORM, ...signatures });
    const images = ops.filter((o): o is ImageOp => o.kind === "image");
    const inspector = images.find((o) => o.image === "inspector")!;
    const customer = images.find((o) => o.image === "customer")!;
    expect(inspector.w / inspector.h).toBeCloseTo(600 / 180, 1);
    expect(customer.w / customer.h).toBeCloseTo(500 / 200, 1);
    expect(inspector.w).toBeLessThanOrEqual(200 + 1e-9);
    expect(inspector.h).toBeLessThanOrEqual(55 + 1e-9);
    const name = ops.find((o): o is TextOp => o.kind === "text" && o.text === "John Smith")!;
    expect(name.size).toBe(8);
    expect(name.y).toBeGreaterThan(inspector.y + inspector.h);
  });

  it("does not print CHANGE in the PDF by default", async () => {
    const { ops } = await planReportPdf({
      formNumber: 1,
      formData: { ...SAMPLE_FORM, oilFilterPressDrop: "30" },
      ...signatures,
    });
    expect(ops.some((o) => o.kind === "text" && o.text === "CHANGE")).toBe(false);
  });
});
