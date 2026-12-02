import { FORM_FIELDS, type FormData } from "@/lib/form-schema";

/** A complete, valid set of form values. */
export function validFormData(overrides: Partial<FormData> = {}): FormData {
  const data = Object.fromEntries(
    FORM_FIELDS.map((f) => {
      if (f.type === "date") return [f.id, "2026-12-02"];
      if (f.type === "number") return [f.id, "10"];
      return [f.id, `${f.label} value`.slice(0, f.max)];
    }),
  ) as FormData;
  return { ...data, ...overrides };
}

/** Smallest valid PNG (1x1 transparent) as a data URL. */
export const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
