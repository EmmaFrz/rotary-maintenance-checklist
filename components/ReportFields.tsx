import { formatDateUS } from "@/lib/dates";
import { FORM_FIELDS, SECTIONS, needsChange, type FormData } from "@/lib/form-schema";

/** Read-only view of every form field, grouped by section as on paper. */
export function ReportFields({ data }: { data: FormData }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {SECTIONS.map((section) => (
        <section
          key={section}
          className={`card p-5 ${section === "Header" || section === "General Inspections" || section === "Comments" ? "lg:col-span-2" : ""}`}
        >
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
            <span aria-hidden="true" className="h-4 w-1 rounded-full bg-blue-600" />
            {section}
          </h2>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 landscape:grid-cols-2">
            {FORM_FIELDS.filter((f) => f.section === section).map((field) => (
              <div
                key={field.id}
                className={field.type === "textarea" ? "landscape:col-span-2" : undefined}
              >
                <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                  {field.label}
                </dt>
                <dd
                  className="mt-0.5 break-words whitespace-pre-wrap text-slate-900"
                  data-field={field.id}
                >
                  {field.type === "date" ? formatDateUS(data[field.id]) : data[field.id]}
                  {needsChange(field, data[field.id]) && (
                    <span className="ml-2 rounded-md bg-red-600 px-2 py-0.5 text-xs font-bold tracking-wide text-white">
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
