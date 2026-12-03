"use client";

import { useState } from "react";
import { Field, fieldDomId } from "@/components/Field";
import { FORM_FIELDS, SECTIONS, formDataSchema, type FormData } from "@/lib/form-schema";

type Errors = Partial<Record<keyof FormData, string>>;

function validate(data: FormData): Errors {
  const result = formDataSchema.safeParse(data);
  if (result.success) return {};
  const errors: Errors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof FormData;
    errors[key] ??= issue.message;
  }
  return errors;
}

interface FormStepProps {
  data: FormData;
  onChange: (data: FormData) => void;
  onContinue: () => void;
}

export function FormStep({ data, onChange, onContinue }: FormStepProps) {
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validate(data) : {};

  function handleContinue() {
    setSubmitted(true);
    const current = validate(data);
    const first = FORM_FIELDS.find((f) => current[f.id]);
    if (!first) {
      onContinue();
      return;
    }
    const element = document.getElementById(fieldDomId(first.id));
    element?.scrollIntoView({ block: "center" });
    element?.focus({ preventScroll: true });
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        handleContinue();
      }}
      className="space-y-6"
    >
      <p className="inline-flex rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 shadow-xs ring-1 ring-slate-200">
        Form No.:&nbsp;<span className="text-slate-500">assigned when sent</span>
      </p>
      {SECTIONS.map((section) => (
        <fieldset key={section} className="card p-5 sm:p-6">
          <legend className="float-left mb-4 flex w-full items-center gap-2 text-base font-semibold text-slate-900">
            <span aria-hidden="true" className="h-4 w-1 rounded-full bg-blue-600" />
            {section}
          </legend>
          <div className="clear-both grid grid-cols-1 gap-x-6 gap-y-4 landscape:grid-cols-2">
            {FORM_FIELDS.filter((f) => f.section === section).map((field) => (
              <Field
                key={field.id}
                field={field}
                value={data[field.id]}
                error={errors[field.id]}
                onChange={(value) => onChange({ ...data, [field.id]: value })}
              />
            ))}
          </div>
        </fieldset>
      ))}
      {submitted && Object.keys(errors).length > 0 && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200">
          Please complete the highlighted fields.
        </p>
      )}
      <div className="flex justify-end">
        <button type="submit" className="btn-primary px-6">
          Continue
        </button>
      </div>
    </form>
  );
}
