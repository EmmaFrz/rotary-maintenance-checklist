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
      <p className="font-medium">
        Form No.: <span className="text-gray-600">assigned when sent</span>
      </p>
      {SECTIONS.map((section) => (
        <fieldset key={section} className="rounded-lg border border-gray-300 p-4">
          <legend className="px-1 text-lg font-semibold">{section}</legend>
          <div className="grid grid-cols-1 gap-4 landscape:grid-cols-2">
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
        <p className="text-red-700">Please complete the highlighted fields.</p>
      )}
      <div className="flex justify-end">
        <button type="submit" className="btn-primary">
          Continue
        </button>
      </div>
    </form>
  );
}
