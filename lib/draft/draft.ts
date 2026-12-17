import { todayISO } from "@/lib/dates";
import { FORM_FIELDS, type FormData } from "@/lib/form-schema";
import type { DraftListItem } from "@/lib/report-types";

// The report in progress lives on the device (SPEC 5.6, PROVISIONAL D5) so it survives an
// expired session, a reload or a closed browser. This device copy never reaches the
// Dashboard; "Save draft" stores the report on the server (/api/drafts) to finish it later.
export const DRAFT_KEY = "rotary-draft-v1";

export type Step = 1 | 2 | 3;

export interface Draft {
  step: Step;
  formData: FormData;
  customerEmail: string;
  inspectorSignature: string | null;
  customerSignature: string | null;
  /** UUID v4 created when the report starts; makes submissions idempotent (SPEC 5.7). */
  submissionId: string;
}

export function newDraft(): Draft {
  const formData = Object.fromEntries(FORM_FIELDS.map((f) => [f.id, ""])) as FormData;
  formData.inspectionDate = todayISO();
  return {
    step: 1,
    formData,
    customerEmail: "",
    inspectorSignature: null,
    customerSignature: null,
    submissionId: crypto.randomUUID(),
  };
}

/** A draft saved on the server, opened again on the form step without signatures. */
export function fromServerDraft(saved: DraftListItem): Draft {
  const base = newDraft();
  return {
    ...base,
    formData: { ...base.formData, ...saved.formData },
    customerEmail: saved.customerEmail,
    submissionId: saved.id,
  };
}

/** The saved draft, or null if there is none or it is unreadable. */
export function loadDraft(storage: Storage = localStorage): Draft | null {
  try {
    const raw = storage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<Draft>;
    if (typeof saved.submissionId !== "string" || typeof saved.formData !== "object") return null;
    const base = newDraft();
    return {
      ...base,
      ...saved,
      formData: { ...base.formData, ...saved.formData },
      step: saved.step === 2 || saved.step === 3 ? saved.step : 1,
    };
  } catch {
    return null;
  }
}

export function saveDraft(draft: Draft, storage: Storage = localStorage) {
  try {
    storage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Storage full or disabled: the report still works, it just is not saved on the device.
  }
}

export function clearDraft(storage: Storage = localStorage) {
  storage.removeItem(DRAFT_KEY);
}
