import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { generateReportPdf, pdfFileName } from "@/lib/pdf/generate";
import { STATIC_ITEMS, VALUE_BOXES } from "@/lib/pdf/layout";
import { FORM_FIELDS } from "@/lib/form-schema";
import { validFormData } from "../fixtures/report";
import { signaturePng } from "../fixtures/pdf-samples";

const staticTexts = STATIC_ITEMS.flatMap((i) => (i.kind === "text" ? [i.text] : []));

describe("PDF layout", () => {
  it.each([
    "Compressed Air Equipment",
    "and Parts, Inc.",
    "Parts & Service!!!",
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
    "By: Compressed Air Equipment and Parts Inc, Boca Raton Fl, Ph. 305-776-8556",
  ])("prints the fixed text %j", (text) => {
    expect(staticTexts).toContain(text);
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
