"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmailStep } from "@/components/EmailStep";
import { FormStep } from "@/components/FormStep";
import { ResultScreen, type SubmitResult } from "@/components/ResultScreen";
import { ReviewStep } from "@/components/ReviewStep";
import { apiFetch } from "@/lib/api-client";
import {
  clearDraft,
  fromServerDraft,
  loadDraft,
  newDraft,
  saveDraft,
  type Draft,
  type Step,
} from "@/lib/draft/draft";

const STEPS = ["Form", "Customer Email", "Review & Sign"] as const;

function StepIndicator({ step }: { step: Step }) {
  return (
    <ol className="card mb-6 flex flex-wrap items-center gap-x-2 gap-y-2 px-4 py-3 text-sm sm:text-base">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const state = n === step ? "current" : n < step ? "done" : "todo";
        return (
          <li
            key={label}
            aria-current={state === "current" ? "step" : undefined}
            className={`flex items-center gap-2 ${state === "current" ? "font-semibold text-slate-900" : state === "done" ? "text-blue-800" : "text-slate-400"}`}
          >
            <span
              className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${state === "current" ? "bg-blue-700 text-white shadow-sm" : state === "done" ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-500"}`}
            >
              {n}
            </span>{" "}
            <span>{label}</span>
            {n < STEPS.length && (
              <span
                aria-hidden="true"
                className="mx-1 hidden h-px w-6 bg-slate-300 sm:block md:w-12"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function ResumeDialog({
  onContinue,
  onDiscard,
}: {
  onContinue: () => void;
  onDiscard: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="resume-title"
      className="card mx-auto max-w-md p-6"
    >
      <h2 id="resume-title" className="text-lg font-semibold text-slate-900">
        Continue the report in progress?
      </h2>
      <p className="mt-1 mb-5 text-sm text-slate-500">
        A report you started on this device was not sent yet.
      </p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDiscard} className="btn-secondary">
          Discard
        </button>
        <button type="button" onClick={onContinue} className="btn-primary">
          Continue
        </button>
      </div>
    </div>
  );
}

/** Opening a server draft while this device holds another report that was never saved. */
function UnsavedReportDialog({
  saving,
  failed,
  onSave,
  onDiscard,
}: {
  saving: boolean;
  failed: boolean;
  onSave: () => void;
  onDiscard: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-title"
      className="card mx-auto max-w-md p-6"
    >
      <h2 id="unsaved-title" className="text-lg font-semibold text-slate-900">
        Another report is in progress
      </h2>
      <p className="mt-1 mb-5 text-sm text-slate-500">
        This device has a report that was not sent or saved as a draft. Save it as a draft before
        opening this one?
      </p>
      {failed && (
        <p role="alert" className="mb-4 text-sm font-medium text-red-600">
          It could not be saved. Check your internet connection and try again.
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDiscard} disabled={saving} className="btn-secondary">
          Discard it
        </button>
        <button type="button" onClick={onSave} disabled={saving} className="btn-primary">
          {saving ? "Saving…" : "Save it as draft"}
        </button>
      </div>
    </div>
  );
}

type State =
  | { phase: "loading" }
  | { phase: "resume"; saved: Draft }
  | { phase: "unsaved"; local: Draft; saving?: boolean; failed?: boolean }
  | { phase: "draftError"; notFound: boolean }
  | {
      phase: "editing";
      draft: Draft;
      dirty: boolean;
      sending?: boolean;
      savingDraft?: boolean;
      draftFailed?: boolean;
    }
  | { phase: "result"; draft: Draft; result: SubmitResult; sending?: boolean };

/** Stores the report on the server as a draft (no signatures). */
async function putDraft(draft: Draft): Promise<boolean> {
  try {
    const res = await apiFetch(`/api/drafts/${draft.submissionId}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ formData: draft.formData, customerEmail: draft.customerEmail }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function openServerDraft(id: string): Promise<State> {
  try {
    const res = await apiFetch(`/api/drafts/${id}`);
    if (res.status === 404) return { phase: "draftError", notFound: true };
    if (!res.ok) throw new Error(String(res.status));
    return { phase: "editing", draft: fromServerDraft(await res.json()), dirty: false };
  } catch {
    return { phase: "draftError", notFound: false };
  }
}

async function sendReport(draft: Draft): Promise<SubmitResult> {
  try {
    const res = await apiFetch("/api/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        submissionId: draft.submissionId,
        formData: draft.formData,
        customerEmail: draft.customerEmail,
        inspectorSignature: draft.inspectorSignature,
        customerSignature: draft.customerSignature,
      }),
    });
    if (!res.ok) return { kind: "notSaved" };
    const body = (await res.json()) as { formNumber: number; emailStatus: string };
    // The server has the report (even if the email failed): the device copy is no longer needed.
    clearDraft();
    return body.emailStatus === "sent"
      ? { kind: "sent", formNumber: body.formNumber, customerEmail: draft.customerEmail }
      : { kind: "emailFailed", formNumber: body.formNumber };
  } catch {
    return { kind: "notSaved" };
  }
}

/** `draftId`: a draft saved on the server to continue (/reports/new?draft=<id>). */
export function NewReport({ draftId }: { draftId?: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ phase: "loading" });

  // Runs in the browser only: reads the saved draft and "today" from the device.
  useEffect(() => {
    const saved = loadDraft();
    if (!draftId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount
      setState(
        saved ? { phase: "resume", saved } : { phase: "editing", draft: newDraft(), dirty: false },
      );
    } else if (saved?.submissionId === draftId) {
      // This device already has the draft, maybe with newer changes and signatures.
      setState({ phase: "editing", draft: saved, dirty: true });
    } else if (saved) {
      setState({ phase: "unsaved", local: saved });
    } else {
      void openServerDraft(draftId).then(setState);
    }
  }, [draftId]);

  // Save on every change, but not a report the user has not touched yet.
  useEffect(() => {
    if (state.phase === "editing" && state.dirty) saveDraft(state.draft);
  }, [state]);

  if (state.phase === "loading") return <p className="text-slate-500">Loading…</p>;

  if (state.phase === "resume") {
    return (
      <ResumeDialog
        onContinue={() => setState({ phase: "editing", draft: state.saved, dirty: true })}
        onDiscard={() => {
          clearDraft();
          setState({ phase: "editing", draft: newDraft(), dirty: false });
        }}
      />
    );
  }

  if (state.phase === "unsaved") {
    const id = draftId!;
    return (
      <UnsavedReportDialog
        saving={!!state.saving}
        failed={!!state.failed}
        onSave={async () => {
          setState({ ...state, saving: true, failed: false });
          if (!(await putDraft(state.local))) {
            setState({ ...state, saving: false, failed: true });
            return;
          }
          clearDraft();
          setState(await openServerDraft(id));
        }}
        onDiscard={async () => {
          clearDraft();
          setState(await openServerDraft(id));
        }}
      />
    );
  }

  if (state.phase === "draftError") {
    return (
      <div role="alert" className="card max-w-2xl space-y-4 p-6">
        <p>
          {state.notFound
            ? "This draft was not found. It may have been sent already or deleted."
            : "The draft could not be loaded. Check your internet connection and try again."}
        </p>
        <div className="flex flex-wrap gap-2">
          {!state.notFound && (
            <button
              type="button"
              onClick={async () => setState(await openServerDraft(draftId!))}
              className="btn-primary"
            >
              Retry
            </button>
          )}
          <Link href="/" className="btn-secondary">
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  /** A fresh report; leaves the ?draft= URL so a reload does not reopen the old draft. */
  function startNew() {
    clearDraft();
    if (draftId) router.replace("/reports/new");
    else setState({ phase: "editing", draft: newDraft(), dirty: false });
  }

  async function submit(draft: Draft) {
    setState((s) => (s.phase === "editing" || s.phase === "result" ? { ...s, sending: true } : s));
    const result = await sendReport(draft);
    setState({ phase: "result", draft, result });
    window.scrollTo({ top: 0 });
  }

  if (state.phase === "result") {
    return (
      <div>
        <h1 className="mb-4 text-2xl font-semibold tracking-tight text-slate-900">New Report</h1>
        <ResultScreen
          result={state.result}
          retrying={!!state.sending}
          onTryAgain={() => submit(state.draft)}
          onNewReport={startNew}
        />
      </div>
    );
  }

  const { draft } = state;
  const update = (changes: Partial<Draft>) =>
    setState((s) =>
      s.phase === "editing" ? { ...s, draft: { ...s.draft, ...changes }, dirty: true } : s,
    );
  const goTo = (step: Step) => {
    update({ step });
    window.scrollTo({ top: 0 });
  };

  async function saveAsDraft() {
    const signed = draft.inspectorSignature || draft.customerSignature;
    if (signed && !window.confirm("Signatures are not saved in a draft. Save the draft anyway?")) {
      return;
    }
    setState((s) => (s.phase === "editing" ? { ...s, savingDraft: true, draftFailed: false } : s));
    if (await putDraft(draft)) {
      clearDraft();
      setState({ phase: "result", draft, result: { kind: "draftSaved" } });
      window.scrollTo({ top: 0 });
    } else {
      setState((s) =>
        s.phase === "editing" ? { ...s, savingDraft: false, draftFailed: true } : s,
      );
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">New Report</h1>
        <button
          type="button"
          onClick={saveAsDraft}
          disabled={state.savingDraft || state.sending}
          className="btn-secondary"
        >
          {state.savingDraft ? "Saving…" : "Save draft"}
        </button>
      </div>
      {state.draftFailed && (
        <p role="alert" className="card mb-4 p-4 text-sm font-medium text-red-700">
          The draft could not be saved. Your data is kept on this device. Check your internet
          connection and try again.
        </p>
      )}
      <StepIndicator step={draft.step} />
      {draft.step === 1 && (
        <FormStep
          data={draft.formData}
          onChange={(formData) => update({ formData })}
          onContinue={() => goTo(2)}
        />
      )}
      {draft.step === 2 && (
        <EmailStep
          email={draft.customerEmail}
          onChange={(customerEmail) => update({ customerEmail })}
          onBack={() => goTo(1)}
          onContinue={() => goTo(3)}
        />
      )}
      {draft.step === 3 && (
        <ReviewStep
          formData={draft.formData}
          customerEmail={draft.customerEmail}
          inspectorSignature={draft.inspectorSignature}
          customerSignature={draft.customerSignature}
          onInspectorSignature={(inspectorSignature) => update({ inspectorSignature })}
          onCustomerSignature={(customerSignature) => update({ customerSignature })}
          onEdit={() => {
            update({ step: 1, inspectorSignature: null, customerSignature: null });
            window.scrollTo({ top: 0 });
          }}
          onSubmit={() => submit(draft)}
          sending={!!state.sending}
        />
      )}
    </div>
  );
}
