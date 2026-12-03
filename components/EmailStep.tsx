"use client";

import { useState } from "react";
import { customerEmailSchema } from "@/lib/form-schema";

interface EmailStepProps {
  email: string;
  onChange: (email: string) => void;
  onBack: () => void;
  onContinue: () => void;
}

export function EmailStep({ email, onChange, onBack, onContinue }: EmailStepProps) {
  const [submitted, setSubmitted] = useState(false);
  const result = customerEmailSchema.safeParse(email);
  const error = submitted && !result.success ? result.error.issues[0].message : undefined;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
        if (result.success) onContinue();
      }}
      className="card max-w-xl space-y-6 p-6"
    >
      <div>
        <label htmlFor="customer-email" className="field-label">
          Customer email
        </label>
        <input
          id="customer-email"
          type="email"
          value={email}
          maxLength={254}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby="customer-email-help"
          onChange={(e) => onChange(e.target.value)}
          className="input"
        />
        <p id="customer-email-help" className="mt-1.5 text-sm text-slate-500">
          The report will be emailed to this address and a copy to the company.
        </p>
        {error && <p className="mt-1.5 text-sm font-medium text-red-600">{error}</p>}
      </div>
      <div className="flex justify-between gap-2 border-t border-slate-100 pt-5">
        <button type="button" onClick={onBack} className="btn-secondary">
          Back
        </button>
        <button type="submit" className="btn-primary">
          Continue
        </button>
      </div>
    </form>
  );
}
