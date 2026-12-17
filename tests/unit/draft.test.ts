import { beforeEach, describe, expect, it } from "vitest";
import {
  DRAFT_KEY,
  clearDraft,
  fromServerDraft,
  loadDraft,
  newDraft,
  saveDraft,
} from "@/lib/draft/draft";
import { FORM_FIELDS, type FormData } from "@/lib/form-schema";

class MemoryStorage implements Storage {
  private items = new Map<string, string>();
  get length() {
    return this.items.size;
  }
  clear() {
    this.items.clear();
  }
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  key(i: number) {
    return [...this.items.keys()][i] ?? null;
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
}

let storage: MemoryStorage;
beforeEach(() => {
  storage = new MemoryStorage();
});

describe("draft", () => {
  it("starts with every field empty except today's date and a UUID v4", () => {
    const draft = newDraft();
    expect(draft.step).toBe(1);
    expect(Object.keys(draft.formData)).toHaveLength(FORM_FIELDS.length);
    expect(draft.formData.inspectionDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(draft.formData.customerName).toBe("");
    expect(draft.submissionId).toMatch(/^[0-9a-f-]{8}-[0-9a-f-]{4}-4/);
    expect(newDraft().submissionId).not.toBe(draft.submissionId);
  });

  it("saves and loads step, data, email, signatures and submissionId", () => {
    const draft = {
      ...newDraft(),
      step: 3 as const,
      customerEmail: "c@example.com",
      inspectorSignature: "data:image/png;base64,AAA",
    };
    draft.formData.customerName = "Acme";
    saveDraft(draft, storage);
    expect(storage.getItem(DRAFT_KEY)).not.toBeNull();
    expect(loadDraft(storage)).toEqual(draft);
  });

  it("returns null when there is nothing or it is unreadable", () => {
    expect(loadDraft(storage)).toBeNull();
    storage.setItem(DRAFT_KEY, "{not json");
    expect(loadDraft(storage)).toBeNull();
    storage.setItem(DRAFT_KEY, JSON.stringify({ step: 2 }));
    expect(loadDraft(storage)).toBeNull();
  });

  it("opens a server draft on the form step, without signatures and with its id", () => {
    const id = crypto.randomUUID();
    const draft = fromServerDraft({
      id,
      formData: { customerName: "Acme" } as FormData,
      customerEmail: "c@example.com",
      createdAt: "2026-12-01T10:00:00Z",
      updatedAt: "2026-12-01T10:00:00Z",
    });
    expect(draft).toMatchObject({
      step: 1,
      submissionId: id,
      customerEmail: "c@example.com",
      inspectorSignature: null,
      customerSignature: null,
    });
    expect(draft.formData.customerName).toBe("Acme");
    expect(draft.formData.serialNo).toBe(""); // fields missing in the saved draft
    expect(Object.keys(draft.formData)).toHaveLength(FORM_FIELDS.length);
  });

  it("clears the saved draft", () => {
    saveDraft(newDraft(), storage);
    clearDraft(storage);
    expect(loadDraft(storage)).toBeNull();
  });
});
