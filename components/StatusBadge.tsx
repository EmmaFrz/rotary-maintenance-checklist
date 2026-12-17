import type { ReportListItem } from "@/lib/report-types";

type Status = ReportListItem["emailStatus"] | "draft";

const STYLES: Record<Status, { label: string; className: string }> = {
  sent: { label: "Sent", className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  failed: { label: "Failed", className: "bg-red-50 text-red-700 ring-red-600/20" },
  pending: { label: "Pending", className: "bg-slate-100 text-slate-600 ring-slate-500/20" },
  draft: { label: "Draft", className: "bg-amber-50 text-amber-700 ring-amber-600/20" },
};

export function StatusBadge({ status }: { status: Status }) {
  const { label, className } = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${className}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}
