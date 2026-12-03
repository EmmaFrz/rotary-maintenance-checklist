"use client";

import { needsChange, type FieldDef } from "@/lib/form-schema";

interface FieldProps {
  field: FieldDef;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}

export const fieldDomId = (id: string) => `field-${id}`;

export function Field({ field, value, error, onChange }: FieldProps) {
  const id = fieldDomId(field.id);
  const errorId = `${id}-error`;
  const common = {
    id,
    name: field.id,
    value,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
    className: "input",
  };

  return (
    <div className={field.type === "textarea" ? "landscape:col-span-2" : undefined}>
      <label htmlFor={id} className="field-label">
        {field.label}
      </label>
      {field.type === "textarea" ? (
        <textarea
          {...common}
          rows={field.id === "comments" ? 6 : 2}
          maxLength={field.max}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          {...common}
          type={field.type === "date" ? "date" : "text"}
          inputMode={field.type === "number" ? "decimal" : undefined}
          maxLength={field.type === "number" ? 6 : field.max}
          autoCorrect={field.noAutocorrect ? "off" : undefined}
          autoCapitalize={field.noAutocorrect ? "none" : undefined}
          spellCheck={field.noAutocorrect ? false : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {field.changeAlert && needsChange(field, value) && (
        <p
          role="status"
          className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 ring-1 ring-red-200"
        >
          <span className="rounded-md bg-red-600 px-2 py-0.5 text-xs font-bold tracking-wide text-white">
            CHANGE
          </span>
          Greater than {field.changeAlert.limit} psi — change the {field.changeAlert.part}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
