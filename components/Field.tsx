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
    className: `input ${error ? "border-red-600" : ""}`,
  };

  return (
    <div className={field.type === "textarea" ? "landscape:col-span-2" : undefined}>
      <label htmlFor={id} className="mb-1 block font-medium">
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
        <p role="status" className="mt-1 flex flex-wrap items-center gap-2 text-red-700">
          <span className="rounded bg-red-700 px-2 py-0.5 text-sm font-bold text-white">
            CHANGE
          </span>
          Greater than {field.changeAlert.limit} psi — change the {field.changeAlert.part}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
