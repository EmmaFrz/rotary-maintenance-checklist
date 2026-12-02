"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DownloadPdfButton } from "@/components/DownloadPdfButton";
import { ResendButton, type ResendResult } from "@/components/ResendButton";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api-client";
import { formatDateTimeUS, formatDateUS } from "@/lib/dates";
import { FORM_FIELDS } from "@/lib/form-schema";
import type { ReportListItem } from "@/lib/report-types";

type Load =
  { state: "loading" } | { state: "error" } | { state: "ready"; reports: ReportListItem[] };

type StatusFilter = "all" | "sent" | "failed";

/** Lowercase text with the number, every form field and the email (SPEC 4.3 search). */
function searchText(r: ReportListItem): string {
  const fields = FORM_FIELDS.map((f) =>
    f.type === "date" ? `${r.formData[f.id]} ${formatDateUS(r.formData[f.id])}` : r.formData[f.id],
  );
  return [String(r.formNumber), ...fields, r.customerEmail].join("\n").toLowerCase();
}

export function Dashboard() {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");

  const fetchReports = useCallback(async () => {
    setLoad({ state: "loading" });
    try {
      const res = await apiFetch("/api/reports");
      if (!res.ok) throw new Error(String(res.status));
      setLoad({ state: "ready", reports: await res.json() });
    } catch {
      setLoad({ state: "error" });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
    void fetchReports();
  }, [fetchReports]);

  const applyResend = (id: string, result: ResendResult) =>
    setLoad((l) =>
      l.state === "ready"
        ? { ...l, reports: l.reports.map((r) => (r.id === id ? { ...r, ...result } : r)) }
        : l,
    );

  const indexed = useMemo(
    () =>
      load.state === "ready" ? load.reports.map((r) => ({ report: r, text: searchText(r) })) : [],
    [load],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return indexed
      .filter(({ report, text }) => {
        const date = report.formData.inspectionDate;
        if (q && !text.includes(q)) return false;
        if (from && date < from) return false;
        if (to && date > to) return false;
        if (status !== "all" && report.emailStatus !== status) return false;
        return true;
      })
      .map(({ report }) => report);
  }, [indexed, query, from, to, status]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-gray-600">Reports are kept for 90 days.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Search</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Number, customer, serial, email…"
            className="input"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">From</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="input"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">To</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="input"
          >
            <option value="all">All</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
          </select>
        </label>
      </div>

      {load.state === "loading" && <p className="text-gray-600">Loading reports…</p>}

      {load.state === "error" && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-red-800">
          <span>The reports could not be loaded.</span>
          <button type="button" onClick={fetchReports} className="btn-secondary">
            Retry
          </button>
        </div>
      )}

      {load.state === "ready" && load.reports.length === 0 && (
        <p className="text-gray-600">No reports in the last 90 days.</p>
      )}

      {load.state === "ready" && load.reports.length > 0 && (
        <>
          <p className="text-sm text-gray-600" aria-live="polite">
            {visible.length} of {load.reports.length} reports
          </p>
          <div className="overflow-x-auto rounded-lg border border-gray-300">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-gray-100">
                <tr>
                  {[
                    "Form No.",
                    "Date of Inspection",
                    "Customer Name",
                    "Brand & Model",
                    "Serial No.",
                    "Sent to",
                    "Status",
                    "Last sent",
                    "Actions",
                  ].map((h) => (
                    <th key={h} scope="col" className="px-3 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id} className="border-t border-gray-200" data-report={r.formNumber}>
                    <td className="px-3 py-2 font-medium">{r.formNumber}</td>
                    <td className="px-3 py-2">{formatDateUS(r.formData.inspectionDate)}</td>
                    <td className="px-3 py-2">{r.formData.customerName}</td>
                    <td className="px-3 py-2">{r.formData.brandModel}</td>
                    <td className="px-3 py-2">{r.formData.serialNo}</td>
                    <td className="px-3 py-2 break-all">{r.customerEmail}</td>
                    <td className="px-3 py-2">
                      <StatusBadge status={r.emailStatus} />
                    </td>
                    <td className="px-3 py-2">
                      {r.lastSentAt ? formatDateTimeUS(r.lastSentAt) : "—"}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-2">
                        <Link href={`/reports/${r.id}`} className="btn-secondary">
                          View
                        </Link>
                        <DownloadPdfButton id={r.id} formNumber={r.formNumber} />
                        <ResendButton
                          id={r.id}
                          formNumber={r.formNumber}
                          customerEmail={r.customerEmail}
                          onResent={(result) => applyResend(r.id, result)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visible.length === 0 && <p className="text-gray-600">No reports match the filters.</p>}
        </>
      )}
    </div>
  );
}
