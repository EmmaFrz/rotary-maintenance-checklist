"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DownloadPdfButton } from "@/components/DownloadPdfButton";
import { ResendButton, type ResendResult } from "@/components/ResendButton";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api-client";
import { formatDateTimeUS, formatDateUS } from "@/lib/dates";
import { FORM_FIELDS } from "@/lib/form-schema";
import type { DraftListItem, ReportListItem } from "@/lib/report-types";

type Load =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; reports: ReportListItem[]; drafts: DraftListItem[] };

type StatusFilter = "all" | "draft" | "sent" | "failed";

/** Lowercase text with the number, every form field and the email (SPEC 4.3 search). */
function searchText(r: Pick<ReportListItem, "formData" | "customerEmail">, number = ""): string {
  const fields = FORM_FIELDS.map((f) =>
    f.type === "date" ? `${r.formData[f.id]} ${formatDateUS(r.formData[f.id])}` : r.formData[f.id],
  );
  return [number, ...fields, r.customerEmail].join("\n").toLowerCase();
}

/** Discards a draft after confirming. */
function DeleteDraftButton({ draft, onDeleted }: { draft: DraftListItem; onDeleted: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);

  async function remove() {
    const name = draft.formData.customerName || "this customer";
    if (!window.confirm(`Delete the draft for ${name}? This cannot be undone.`)) return;
    setDeleting(true);
    setFailed(false);
    try {
      const res = await apiFetch(`/api/drafts/${draft.id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error(String(res.status));
      onDeleted();
    } catch {
      setFailed(true);
      setDeleting(false);
    }
  }

  return (
    <button
      type="button"
      onClick={remove}
      disabled={deleting}
      className="btn-secondary whitespace-nowrap"
    >
      {deleting ? "Deleting…" : failed ? "Delete failed — retry" : "Delete"}
    </button>
  );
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
      const [reportsRes, draftsRes] = await Promise.all([
        apiFetch("/api/reports"),
        apiFetch("/api/drafts"),
      ]);
      if (!reportsRes.ok) throw new Error(String(reportsRes.status));
      if (!draftsRes.ok) throw new Error(String(draftsRes.status));
      setLoad({ state: "ready", reports: await reportsRes.json(), drafts: await draftsRes.json() });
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

  const removeDraft = (id: string) =>
    setLoad((l) =>
      l.state === "ready" ? { ...l, drafts: l.drafts.filter((d) => d.id !== id) } : l,
    );

  const indexed = useMemo(
    () =>
      load.state === "ready"
        ? {
            reports: load.reports.map((r) => ({
              item: r,
              text: searchText(r, String(r.formNumber)),
            })),
            drafts: load.drafts.map((d) => ({ item: d, text: searchText(d) })),
          }
        : { reports: [], drafts: [] },
    [load],
  );

  const { visible, visibleDrafts } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = ({
      item,
      text,
    }: {
      item: { formData: { inspectionDate: string } };
      text: string;
    }) => {
      const date = item.formData.inspectionDate;
      if (q && !text.includes(q)) return false;
      if (from && date < from) return false;
      if (to && date > to) return false;
      return true;
    };
    return {
      visibleDrafts:
        status === "all" || status === "draft"
          ? indexed.drafts.filter(matches).map(({ item }) => item)
          : [],
      visible:
        status === "draft"
          ? []
          : indexed.reports
              .filter((r) => matches(r) && (status === "all" || r.item.emailStatus === status))
              .map(({ item }) => item),
    };
  }, [indexed, query, from, to, status]);

  const total = load.state === "ready" ? load.reports.length + load.drafts.length : 0;
  const shown = visible.length + visibleDrafts.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Dashboard</h1>
          <p className="mt-0.5 text-sm text-slate-500">Reports are kept for 90 days.</p>
        </div>
      </div>

      <div className="card grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <label className="block">
          <span className="field-label">Search</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Number, customer, serial, email…"
            className="input"
          />
        </label>
        <label className="block">
          <span className="field-label">From</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="input"
          />
        </label>
        <label className="block">
          <span className="field-label">To</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input" />
        </label>
        <label className="block">
          <span className="field-label">Status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="input"
          >
            <option value="all">All</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
          </select>
        </label>
      </div>

      {load.state === "loading" && <p className="card p-6 text-slate-500">Loading reports…</p>}

      {load.state === "error" && (
        <div role="alert" className="card flex flex-wrap items-center gap-3 p-4 text-red-700">
          <span>The reports could not be loaded.</span>
          <button type="button" onClick={fetchReports} className="btn-secondary">
            Retry
          </button>
        </div>
      )}

      {load.state === "ready" && total === 0 && (
        <p className="card p-10 text-center text-slate-500">No reports in the last 90 days.</p>
      )}

      {load.state === "ready" && total > 0 && (
        <>
          <p className="text-sm text-slate-500" aria-live="polite">
            {shown} of {total} reports
          </p>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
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
                    <th
                      key={h}
                      scope="col"
                      className="px-4 py-3 text-xs font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleDrafts.map((d) => (
                  <tr
                    key={d.id}
                    className="border-t border-slate-100 transition-colors hover:bg-blue-50/40"
                    data-draft={d.id}
                  >
                    <td className="px-4 py-3 text-slate-400">—</td>
                    <td className="px-4 py-3 text-slate-700">
                      {d.formData.inspectionDate ? formatDateUS(d.formData.inspectionDate) : "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{d.formData.customerName}</td>
                    <td className="px-4 py-3 text-slate-700">{d.formData.brandModel}</td>
                    <td className="px-4 py-3 text-slate-700">{d.formData.serialNo}</td>
                    <td
                      className="max-w-56 truncate px-4 py-3 text-slate-700"
                      title={d.customerEmail}
                    >
                      {d.customerEmail || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <StatusBadge status="draft" />
                    </td>
                    <td className="px-4 py-3 text-slate-700">—</td>
                    <td className="px-4 py-3 text-slate-700">
                      <div className="flex gap-2">
                        <Link href={`/reports/new?draft=${d.id}`} className="btn-primary">
                          Continue
                        </Link>
                        <DeleteDraftButton draft={d} onDeleted={() => removeDraft(d.id)} />
                      </div>
                    </td>
                  </tr>
                ))}
                {visible.map((r) => (
                  <tr
                    key={r.id}
                    className="border-t border-slate-100 transition-colors hover:bg-blue-50/40"
                    data-report={r.formNumber}
                  >
                    <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">
                      {r.formNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatDateUS(r.formData.inspectionDate)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{r.formData.customerName}</td>
                    <td className="px-4 py-3 text-slate-700">{r.formData.brandModel}</td>
                    <td className="px-4 py-3 text-slate-700">{r.formData.serialNo}</td>
                    <td
                      className="max-w-56 truncate px-4 py-3 text-slate-700"
                      title={r.customerEmail}
                    >
                      {r.customerEmail}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <StatusBadge status={r.emailStatus} />
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {r.lastSentAt ? formatDateTimeUS(r.lastSentAt) : "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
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
          {shown === 0 && (
            <p className="card p-6 text-center text-slate-500">No reports match the filters.</p>
          )}
        </>
      )}
    </div>
  );
}
