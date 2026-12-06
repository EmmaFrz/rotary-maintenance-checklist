import { describe, expect, it } from "vitest";
import {
  FORM_FIELDS,
  customerEmailSchema,
  formDataSchema,
  signatureSchema,
  submitReportSchema,
} from "@/lib/form-schema";
import { TINY_PNG_DATA_URL, validFormData } from "../fixtures/report";

const errorsFor = (data: Record<string, string>) => {
  const result = formDataSchema.safeParse(data);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

describe("FORM_FIELDS", () => {
  it("defines the 31 fields of SPEC 6 with unique ids", () => {
    expect(FORM_FIELDS).toHaveLength(31);
    expect(new Set(FORM_FIELDS.map((f) => f.id)).size).toBe(31);
  });

  it("has one Motor Amp field per line (L1, L2, L3)", () => {
    const amps = FORM_FIELDS.filter((f) => f.id.startsWith("motorAmp"));
    expect(amps.map((f) => f.label)).toEqual(["Motor Amp L1", "Motor Amp L2", "Motor Amp L3"]);
    expect(amps.every((f) => f.section === "Electrical Inspection")).toBe(true);
  });
});

describe("formDataSchema", () => {
  it("accepts a complete form and trims values", () => {
    const parsed = formDataSchema.parse(validFormData({ customerName: "  Acme  " }));
    expect(parsed.customerName).toBe("Acme");
  });

  it("requires every field, including whitespace-only values", () => {
    const empty = Object.fromEntries(FORM_FIELDS.map((f) => [f.id, "   "]));
    const errors = errorsFor(empty);
    expect(Object.keys(errors)).toHaveLength(FORM_FIELDS.length);
    expect(errors.customerName).toBe("Required");
    expect(errorsFor({}).comments).toBeDefined();
  });

  it("enforces max lengths", () => {
    expect(errorsFor(validFormData({ customerName: "a".repeat(60) })).customerName).toBeUndefined();
    expect(errorsFor(validFormData({ customerName: "a".repeat(61) })).customerName).toBe(
      "Maximum 60 characters",
    );
    expect(errorsFor(validFormData({ comments: "a".repeat(701) })).comments).toBe(
      "Maximum 700 characters",
    );
  });

  it.each(["0", "25", "25.01", "999.99", "9.5"])("accepts pressure %s", (v) => {
    expect(errorsFor(validFormData({ oilFilterPressDrop: v })).oilFilterPressDrop).toBeUndefined();
  });

  it.each(["1000", "25.001", "-1", "abc", "1e2", ".5", "25."])("rejects pressure %s", (v) => {
    expect(errorsFor(validFormData({ separatorPressDrop: v })).separatorPressDrop).toMatch(
      /0 to 999.99/,
    );
  });

  it("validates the inspection date", () => {
    expect(
      errorsFor(validFormData({ inspectionDate: "2026-02-28" })).inspectionDate,
    ).toBeUndefined();
    expect(errorsFor(validFormData({ inspectionDate: "2026-02-30" })).inspectionDate).toBe(
      "Enter a valid date",
    );
    expect(errorsFor(validFormData({ inspectionDate: "12/02/2026" })).inspectionDate).toBe(
      "Enter a valid date",
    );
  });
});

describe("customerEmailSchema", () => {
  it("accepts a valid email and trims it", () => {
    expect(customerEmailSchema.parse(" customer@example.com ")).toBe("customer@example.com");
  });

  it.each(["", "customer", "customer@", "a b@example.com"])("rejects %j", (v) => {
    expect(customerEmailSchema.safeParse(v).success).toBe(false);
  });

  it("rejects more than 254 characters", () => {
    expect(customerEmailSchema.safeParse(`${"a".repeat(243)}@example.com`).success).toBe(false);
  });
});

describe("signatureSchema", () => {
  it("accepts a PNG data URL", () => {
    expect(signatureSchema.safeParse(TINY_PNG_DATA_URL).success).toBe(true);
  });

  it("rejects other formats and fake PNG headers", () => {
    expect(signatureSchema.safeParse("data:image/jpeg;base64,/9j/4AAQ").success).toBe(false);
    expect(signatureSchema.safeParse(`data:image/png;base64,${btoa("not a png")}`).success).toBe(
      false,
    );
    expect(signatureSchema.safeParse("data:image/png;base64,***").success).toBe(false);
  });

  it("rejects signatures over 500 KB", () => {
    const header = atob(TINY_PNG_DATA_URL.split(",")[1]);
    const big = btoa(header + "\0".repeat(500 * 1024));
    expect(signatureSchema.safeParse(`data:image/png;base64,${big}`).success).toBe(false);
  });
});

describe("submitReportSchema", () => {
  const body = {
    submissionId: crypto.randomUUID(),
    formData: validFormData(),
    customerEmail: "customer@example.com",
    inspectorSignature: TINY_PNG_DATA_URL,
    customerSignature: TINY_PNG_DATA_URL,
  };

  it("accepts a complete body", () => {
    expect(submitReportSchema.safeParse(body).success).toBe(true);
  });

  it("requires a UUID v4 submissionId and both signatures", () => {
    expect(submitReportSchema.safeParse({ ...body, submissionId: "123" }).success).toBe(false);
    expect(submitReportSchema.safeParse({ ...body, customerSignature: "" }).success).toBe(false);
  });
});
