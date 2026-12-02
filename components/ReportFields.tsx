import { formatDateUS } from "@/lib/dates";
import { FORM_FIELDS, SECTIONS, needsChange, type FormData } from "@/lib/form-schema";

/** Read-only view of every form field, grouped by section as on paper. */
export function ReportFields({ data }: { data: FormData }) {
  return (
    <div className="space-y-4">
      {SECTIONS.map((section) => (
        <section key={section} className="rounded-lg border border-gray-300 p-4">
          <h2 className="mb-2 text-lg font-semibold">{section}</h2>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 landscape:grid-cols-2">
            {FORM_FIELDS.filter((f) => f.section === section).map((field) => (
              <div
                key={field.id}
                className={field.type === "textarea" ? "landscape:col-span-2" : undefined}
              >
                <dt className="text-sm text-gray-600">{field.label}</dt>
                <dd className="break-words whitespace-pre-wrap" data-field={field.id}>
                  {field.type === "date" ? formatDateUS(data[field.id]) : data[field.id]}
                  {needsChange(field, data[field.id]) && (
                    <span className="ml-2 rounded bg-red-700 px-2 py-0.5 text-sm font-bold text-white">
                      CHANGE
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
