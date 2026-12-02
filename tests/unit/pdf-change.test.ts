import { describe, expect, it, vi } from "vitest";
import { planReportPdf, type DrawOp } from "@/lib/pdf/generate";
import { SAMPLE_FORM, signaturePng } from "../fixtures/pdf-samples";

vi.mock("@/lib/business-rules", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/business-rules")>()),
  SHOW_CHANGE_IN_PDF: true,
}));

type TextOp = Extract<DrawOp, { kind: "text" }>;

describe("SHOW_CHANGE_IN_PDF = true", () => {
  it("prints CHANGE in red to the right of a value over the limit, inside the box", async () => {
    const { ops } = await planReportPdf({
      formNumber: 1,
      formData: { ...SAMPLE_FORM, oilFilterPressDrop: "999.99", separatorPressDrop: "9" },
      inspectorSignature: signaturePng(),
      customerSignature: signaturePng(),
    });
    const texts = ops.filter((o): o is TextOp => o.kind === "text");
    const changes = texts.filter((o) => o.text === "CHANGE");
    expect(changes).toHaveLength(1); // separator at its limit: no alert
    const [change] = changes;
    const value = texts.find((o) => o.text === "999.99")!;
    expect(change.color).toBe("red");
    expect(change.x).toBeGreaterThan(value.x + value.width);
    expect(change.x + change.width).toBeLessThanOrEqual(change.box!.x + change.box!.w);
  });
});
