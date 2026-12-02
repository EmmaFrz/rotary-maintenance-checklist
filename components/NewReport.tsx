"use client";

import { useState } from "react";
import { EmailStep } from "@/components/EmailStep";
import { FormStep } from "@/components/FormStep";
import { ReviewStep } from "@/components/ReviewStep";
import { todayISO } from "@/lib/dates";
import { useIsClient } from "@/lib/hooks/use-is-client";
import { FORM_FIELDS, type FormData } from "@/lib/form-schema";

export type Step = 1 | 2 | 3;

const STEPS = ["Form", "Customer Email", "Review & Sign"] as const;

export function emptyFormData(): FormData {
  const data = Object.fromEntries(FORM_FIELDS.map((f) => [f.id, ""])) as FormData;
  data.inspectionDate = todayISO();
  return data;
}

function StepIndicator({ step }: { step: Step }) {
  return (
    <ol className="mb-6 flex flex-wrap gap-x-4 gap-y-1 text-sm sm:text-base">
      {STEPS.map((label, i) => (
        <li
          key={label}
          aria-current={step === i + 1 ? "step" : undefined}
          className="text-gray-500 aria-[current=step]:font-semibold aria-[current=step]:text-blue-900"
        >
          {i + 1} {label}
          {i < STEPS.length - 1 && <span className="ml-4 text-gray-400">→</span>}
        </li>
      ))}
    </ol>
  );
}

export function NewReport() {
  // Rendered only in the browser: "today" comes from the device clock.
  const isClient = useIsClient();
  const [step, setStep] = useState<Step>(1);
  const [formData, setFormData] = useState<FormData>(emptyFormData);
  const [customerEmail, setCustomerEmail] = useState("");
  const [inspectorSignature, setInspectorSignature] = useState<string | null>(null);
  const [customerSignature, setCustomerSignature] = useState<string | null>(null);

  function goTo(next: Step) {
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  if (!isClient) return <p className="text-gray-600">Loading…</p>;

  return (
    <div>
      <h1 className="mb-2 text-2xl font-semibold">New Report</h1>
      <StepIndicator step={step} />
      {step === 1 && <FormStep data={formData} onChange={setFormData} onContinue={() => goTo(2)} />}
      {step === 2 && (
        <EmailStep
          email={customerEmail}
          onChange={setCustomerEmail}
          onBack={() => goTo(1)}
          onContinue={() => goTo(3)}
        />
      )}
      {step === 3 && (
        <ReviewStep
          formData={formData}
          customerEmail={customerEmail}
          inspectorSignature={inspectorSignature}
          customerSignature={customerSignature}
          onInspectorSignature={setInspectorSignature}
          onCustomerSignature={setCustomerSignature}
          onEdit={() => {
            setInspectorSignature(null);
            setCustomerSignature(null);
            goTo(1);
          }}
          onSubmit={() => {}}
          sending={false}
        />
      )}
    </div>
  );
}
