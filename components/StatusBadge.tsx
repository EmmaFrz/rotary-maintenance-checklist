import type { ReportListItem } from "@/lib/report-types";

const STYLES: Record<ReportListItem["emailStatus"], { label: string; className: string }> = {
  sent: { label: "Sent", className: "bg-green-100 text-green-900" },
  failed: { label: "Failed", className: "bg-red-100 text-red-900" },
  pending: { label: "Pending", className: "bg-gray-100 text-gray-800" },
};

export function StatusBadge({ status }: { status: ReportListItem["emailStatus"] }) {
  const { label, className } = STYLES[status];
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-sm font-medium ${className}`}>
      {label}
    </span>
  );
}
