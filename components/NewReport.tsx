"use client";

import { useEffect, useState } from "react";
import { EmailStep } from "@/components/EmailStep";
import { FormStep } from "@/components/FormStep";
import { ResultScreen, type SubmitResult } from "@/components/ResultScreen";
import { ReviewStep } from "@/components/ReviewStep";
import { apiFetch } from "@/lib/api-client";
import {
  clearDraft,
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

type State =
  | { phase: "loading" }
  | { phase: "resume"; saved: Draft }
  | { phase: "editing"; draft: Draft; dirty: boolean; sending?: boolean }
  | { phase: "result"; draft: Draft; result: SubmitResult; sending?: boolean };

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

export function NewReport() {
  const [state, setState] = useState<State>({ phase: "loading" });

  // Runs in the browser only: reads the saved draft and "today" from the device.
  useEffect(() => {
    const saved = loadDraft();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount
    setState(
      saved ? { phase: "resume", saved } : { phase: "editing", draft: newDraft(), dirty: false },
    );
  }, []);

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
          onNewReport={() => {
            clearDraft();
            setState({ phase: "editing", draft: newDraft(), dirty: false });
          }}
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

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-slate-900">New Report</h1>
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
