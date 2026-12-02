import { describe, expect, it } from "vitest";
import { OIL_FILTER_LIMIT_PSI, SEPARATOR_LIMIT_PSI } from "@/lib/business-rules";
import { FORM_FIELDS, needsChange, type FieldDef } from "@/lib/form-schema";

const field = (id: string) => FORM_FIELDS.find((f) => f.id === id) as FieldDef;
const oil = field("oilFilterPressDrop");
const separator = field("separatorPressDrop");

describe("needsChange", () => {
  it("uses the business-rules limits", () => {
    expect(oil.changeAlert?.limit).toBe(OIL_FILTER_LIMIT_PSI);
    expect(separator.changeAlert?.limit).toBe(SEPARATOR_LIMIT_PSI);
  });

  it("does not alert at the oil filter limit (25)", () => {
    expect(needsChange(oil, "25")).toBe(false);
    expect(needsChange(oil, "25.00")).toBe(false);
  });

  it("alerts above the oil filter limit (25.01)", () => {
    expect(needsChange(oil, "25.01")).toBe(true);
  });

  it("does not alert at the separator limit and alerts just above it", () => {
    expect(needsChange(separator, String(SEPARATOR_LIMIT_PSI))).toBe(false);
    expect(needsChange(separator, `${SEPARATOR_LIMIT_PSI}.01`)).toBe(true);
  });

  it("ignores empty, invalid values and fields without alerts", () => {
    expect(needsChange(oil, "")).toBe(false);
    expect(needsChange(oil, "abc")).toBe(false);
    expect(needsChange(field("customerName"), "100")).toBe(false);
  });
});
