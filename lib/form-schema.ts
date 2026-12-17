import { z } from "zod";
import { OIL_FILTER_LIMIT_PSI, SEPARATOR_LIMIT_PSI } from "@/lib/business-rules";

// The ONLY place where the form fields are defined (SPEC 6). The form, validation,
// detail page, search and PDF are all derived from FORM_FIELDS.
// Max lengths are PROVISIONAL (D11) and may be tuned when laying out the PDF.

export const SECTIONS = [
  "Header",
  "General Inspections",
  "Electrical Inspection",
  "Diagnostic Inspections — Fluid",
  "Dryer Inspection",
  "Inline Filter",
  "Comments",
  "Signatures",
] as const;

export type Section = (typeof SECTIONS)[number];
export type FieldType = "date" | "text" | "textarea" | "number";

export interface FieldDef {
  id: string;
  label: string;
  section: Section;
  type: FieldType;
  /** Max characters for text and textarea fields. */
  max?: number;
  /** Disable autocorrect and auto-capitalization (e.g. serial numbers). */
  noAutocorrect?: boolean;
  /** Pressure alert (SPEC 7): "CHANGE" when the value is greater than `limit`. */
  changeAlert?: { limit: number; part: string };
}

// prettier-ignore
export const FORM_FIELDS = [
  { id: "inspectionDate", label: "Date of Inspection", section: "Header", type: "date" },
  { id: "customerName", label: "Customer Name", section: "Header", type: "text", max: 60 },
  { id: "customerAddress", label: "Customer Address", section: "Header", type: "textarea", max: 120 },
  { id: "contactPerson", label: "Contact Person", section: "Header", type: "text", max: 60 },
  { id: "brandModel", label: "Brand & Model", section: "Header", type: "text", max: 40 },
  { id: "serialNo", label: "Serial No", section: "Header", type: "text", max: 40, noAutocorrect: true },
  { id: "totalRunningHours", label: "Total Running Hours", section: "General Inspections", type: "text", max: 20 },
  { id: "pressOffLine", label: "Press (Off Line)", section: "General Inspections", type: "text", max: 10 },
  { id: "pressOnLine", label: "Press (On Line)", section: "General Inspections", type: "text", max: 10 },
  { id: "airendDischargeTemp", label: "Airend Discharge Temperature", section: "General Inspections", type: "text", max: 20 },
  { id: "oilFilterPressDrop", label: "Oil Filter Press Drop (PSI)", section: "General Inspections", type: "number", changeAlert: { limit: OIL_FILTER_LIMIT_PSI, part: "filter" } },
  { id: "separatorPressDrop", label: "Separator Press Drop (PSI)", section: "General Inspections", type: "number", changeAlert: { limit: SEPARATOR_LIMIT_PSI, part: "separator" } },
  { id: "inletAirFilter", label: "Inlet Air Filter", section: "General Inspections", type: "text", max: 20 },
  { id: "coolantLevel", label: "Coolant Level", section: "General Inspections", type: "text", max: 20 },
  { id: "cleanScavengeOrificeScreen", label: "Clean Scavenge Orifice & Screen", section: "General Inspections", type: "text", max: 20 },
  { id: "roomAmbientTemp", label: "Room Ambient Temperature", section: "General Inspections", type: "text", max: 20 },
  { id: "motorGrease", label: "Motor(s) Grease", section: "General Inspections", type: "text", max: 20 },
  { id: "cleanOilAirRadiator", label: "Clean Oil Air Radiator", section: "General Inspections", type: "text", max: 20 },
  { id: "powerInput", label: "Power Input", section: "Electrical Inspection", type: "text", max: 20 },
  { id: "voltageFullLoad", label: "Voltage (Full Load)", section: "Electrical Inspection", type: "text", max: 15 },
  { id: "motorAmpL1", label: "Motor Amp L1", section: "Electrical Inspection", type: "text", max: 10 },
  { id: "motorAmpL2", label: "Motor Amp L2", section: "Electrical Inspection", type: "text", max: 10 },
  { id: "motorAmpL3", label: "Motor Amp L3", section: "Electrical Inspection", type: "text", max: 10 },
  { id: "coolantType", label: "Coolant Type", section: "Diagnostic Inspections — Fluid", type: "text", max: 30 },
  { id: "dewpoint", label: "Dewpoint", section: "Dryer Inspection", type: "text", max: 15 },
  { id: "blowOutCondenserCoils", label: "Blow out condenser coils", section: "Dryer Inspection", type: "text", max: 15 },
  { id: "dryerDrain", label: "Drain", section: "Dryer Inspection", type: "text", max: 15 },
  { id: "inlineFilterConditions", label: "Conditions", section: "Inline Filter", type: "text", max: 15 },
  { id: "inlineFilterDrain", label: "Drain", section: "Inline Filter", type: "text", max: 15 },
  { id: "comments", label: "Comments", section: "Comments", type: "textarea", max: 700 }, // required: PROVISIONAL (D9)
  { id: "inspectedBy", label: "Inspected By (name)", section: "Signatures", type: "text", max: 40 },
] as const satisfies readonly FieldDef[];

export type FieldId = (typeof FORM_FIELDS)[number]["id"];
export type FormData = Record<FieldId, string>;

const REQUIRED = "Required";

/** Accepts YYYY-MM-DD for a real calendar date. */
const dateSchema = z
  .string()
  .trim()
  .min(1, REQUIRED)
  .refine((v) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return (
      d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
    );
  }, "Enter a valid date");

/** 0 to 999.99 with up to 2 decimals, kept as the typed string. */
const psiSchema = z
  .string()
  .trim()
  .min(1, REQUIRED)
  .regex(/^\d{1,3}(\.\d{1,2})?$/, "Enter a number from 0 to 999.99 (up to 2 decimals)");

function fieldSchema(field: FieldDef) {
  if (field.type === "date") return dateSchema;
  if (field.type === "number") return psiSchema;
  return z.string().trim().min(1, REQUIRED).max(field.max!, `Maximum ${field.max} characters`);
}

export const formDataSchema = z.object(
  Object.fromEntries(FORM_FIELDS.map((f) => [f.id, fieldSchema(f)])) as Record<
    FieldId,
    z.ZodString
  >,
);

export const customerEmailSchema = z
  .string()
  .trim()
  .max(254, "Maximum 254 characters")
  .pipe(z.email("Enter a valid email address"));

export const SIGNATURE_MAX_BYTES = 500 * 1024;
const PNG_PREFIX = "data:image/png;base64,";
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Decodes a PNG data URL, or returns null if it is not a valid PNG within the size limit. */
export function decodeSignature(dataUrl: string): Uint8Array | null {
  if (!dataUrl.startsWith(PNG_PREFIX)) return null;
  const base64 = dataUrl.slice(PNG_PREFIX.length);
  if (base64.length > Math.ceil(SIGNATURE_MAX_BYTES / 3) * 4) return null;
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    return null;
  }
  if (binary.length > SIGNATURE_MAX_BYTES) return null;
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return PNG_MAGIC.every((b, i) => bytes[i] === b) ? bytes : null;
}

export const signatureSchema = z
  .string()
  .refine((v) => decodeSignature(v) !== null, "Signature must be a PNG image of 500 KB or less");

export const submitReportSchema = z.object({
  submissionId: z.uuidv4(),
  formData: formDataSchema,
  customerEmail: customerEmailSchema,
  inspectorSignature: signatureSchema,
  customerSignature: signatureSchema,
});

/** A draft may be incomplete: any field can be empty, only the lengths are limited. */
export const draftSchema = z.object({
  formData: z.object(
    Object.fromEntries(
      FORM_FIELDS.map((f: FieldDef) => {
        const max = f.max ?? 20; // dates and PSI values are short
        return [f.id, z.string().max(max, `Maximum ${max} characters`)];
      }),
    ) as Record<FieldId, z.ZodString>,
  ),
  customerEmail: z.string().max(254, "Maximum 254 characters"),
});

/** True when the field has a pressure alert and the value is greater than its limit. */
export function needsChange(field: FieldDef, value: string): boolean {
  if (!field.changeAlert) return false;
  const n = Number(value.trim());
  return value.trim() !== "" && Number.isFinite(n) && n > field.changeAlert.limit;
}

export type SubmitReportInput = z.infer<typeof submitReportSchema>;
