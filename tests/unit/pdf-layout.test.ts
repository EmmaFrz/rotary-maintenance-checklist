import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { generateReportPdf, pdfFileName, planReportPdf } from "@/lib/pdf/generate";
import { STATIC_ITEMS, VALUE_BOXES } from "@/lib/pdf/layout";
import { FORM_FIELDS } from "@/lib/form-schema";
import { validFormData } from "../fixtures/report";
import { signaturePng } from "../fixtures/pdf-samples";

const staticTexts = STATIC_ITEMS.flatMap((i) => (i.kind === "text" ? [i.text] : []));

describe("PDF layout", () => {
  it.each([
    "Maintenance Checklist - ROTARY",
    "General Inspections",
    "Electrical Inspection",
    "POWER INPUT",
    "Diagnostic Inspections",
    "FLUID",
    "Dryer Inspection",
    "Inline Filter",
    "NOTE:",
    "Oil Filter Press Drop (PSI) Greater than 25 psi (CHANGE)",
    "Separator Press Drop (PSI) Greater than 9-12 psi (CHANGE)",
    "Comments",
    "Inspected By :",
    "Customer Signature:",
    "By: Compressed Air Equipment and Parts Inc, Boca Raton Fl, Ph. 561-213-7679 · www.caepinc.com",
    "Ph. 561-213-7679 · www.caepinc.com",
  ])("prints the fixed text %j", (text) => {
    expect(staticTexts).toContain(text);
  });

  it("prints Motor Amp with one blank per line", () => {
    expect(staticTexts).toEqual(expect.arrayContaining(["Motor Amp", "L1", "L2", "L3"]));
    const [l1, l2, l3] = ["motorAmpL1", "motorAmpL2", "motorAmpL3"] as const;
    expect(VALUE_BOXES[l1].y).toBe(VALUE_BOXES[l2].y);
    expect(VALUE_BOXES[l2].x).toBeGreaterThan(VALUE_BOXES[l1].x + VALUE_BOXES[l1].w);
    expect(VALUE_BOXES[l3].x).toBeGreaterThan(VALUE_BOXES[l2].x + VALUE_BOXES[l2].w);
  });

  it("puts the company logo in the letterhead", async () => {
    const { ops } = await planReportPdf({
      formNumber: 1,
      formData: validFormData(),
      inspectorSignature: signaturePng(),
      customerSignature: signaturePng(),
    });
    const logo = ops.find((o) => o.kind === "image" && o.image === "logo");
    expect(logo).toMatchObject({ kind: "image", x: 36 });
    if (logo?.kind === "image") {
      expect(logo.y).toBeLessThan(110);
      expect(logo.w / logo.h).toBeGreaterThan(5);
    }
  });

  it("has a place for every form field", () => {
    for (const field of FORM_FIELDS) expect(VALUE_BOXES[field.id]).toBeDefined();
  });

  it("generates a single Letter page with the title and author", async () => {
    const bytes = await generateReportPdf({
      formNumber: 291052,
      formData: validFormData(),
      inspectorSignature: signaturePng(),
      customerSignature: signaturePng(),
    });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    const { width, height } = doc.getPage(0).getSize();
    expect([width, height]).toEqual([612, 792]);
    expect(doc.getTitle()).toBe("Maintenance Checklist 291052");
    expect(doc.getAuthor()).toBe("Compressed Air Equipment and Parts, Inc.");
    expect(pdfFileName(291052)).toBe("Maintenance-Checklist-291052.pdf");
  });
});
