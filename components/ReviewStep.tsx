"use client";

import { ReportFields } from "@/components/ReportFields";
import { SignaturePad } from "@/components/SignaturePad";
import type { FormData } from "@/lib/form-schema";
import { useOnline } from "@/lib/hooks/use-online";

interface ReviewStepProps {
  formData: FormData;
  customerEmail: string;
  inspectorSignature: string | null;
  customerSignature: string | null;
  onInspectorSignature: (value: string | null) => void;
  onCustomerSignature: (value: string | null) => void;
  /** Called after the user confirms; the parent clears both signatures and goes to step 1. */
  onEdit: () => void;
  onSubmit: () => void;
  sending: boolean;
}

export function ReviewStep(props: ReviewStepProps) {
  const online = useOnline();
  const canSubmit =
    !!props.inspectorSignature && !!props.customerSignature && online && !props.sending;

  function edit() {
    if (window.confirm("Editing will clear both signatures.")) props.onEdit();
  }

  return (
    <div className="space-y-6">
      <ReportFields data={props.formData} />
      <section className="card p-5">
        <h2 className="mb-1 text-xs font-medium tracking-wide text-slate-500 uppercase">
          Customer email
        </h2>
        <p data-field="customerEmail" className="break-words text-slate-900">
          {props.customerEmail}
        </p>
      </section>
      <section className="card grid grid-cols-1 gap-6 p-5 landscape:grid-cols-2">
        <SignaturePad
          label={`Inspected By — ${props.formData.inspectedBy}`}
          value={props.inspectorSignature}
          onChange={props.onInspectorSignature}
        />
        <SignaturePad
          label="Customer Signature"
          value={props.customerSignature}
          onChange={props.onCustomerSignature}
        />
      </section>
      <div className="card flex flex-wrap justify-between gap-2 p-3">
        <button type="button" onClick={edit} disabled={props.sending} className="btn-secondary">
          Edit report
        </button>
        <button
          type="button"
          onClick={props.onSubmit}
          disabled={!canSubmit}
          className="btn-primary px-6"
        >
          {props.sending ? "Sending…" : "Submit & Send"}
        </button>
      </div>
    </div>
  );
}
