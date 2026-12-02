"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DownloadPdfButton } from "@/components/DownloadPdfButton";
import { ResendButton } from "@/components/ResendButton";
import { ReportFields } from "@/components/ReportFields";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api-client";
import { formatDateTimeUS } from "@/lib/dates";
import type { ReportDetail } from "@/lib/report-types";

type Load =
  | { state: "loading" }
  | { state: "notFound" }
  | { state: "error" }
  | { state: "ready"; report: ReportDetail };

const when = (value: string | null) => (value ? formatDateTimeUS(value) : "—");

export function ReportDetailView({ id }: { id: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });

  const fetchReport = useCallback(async () => {
    setLoad({ state: "loading" });
    try {
      const res = await apiFetch(`/api/reports/${id}`);
      if (res.status === 404) return setLoad({ state: "notFound" });
      if (!res.ok) throw new Error(String(res.status));
      setLoad({ state: "ready", report: await res.json() });
    } catch {
      setLoad({ state: "error" });
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
    void fetchReport();
  }, [fetchReport]);

  const back = (
    <Link href="/" className="btn-secondary">
      Back to Dashboard
    </Link>
  );

  if (load.state === "loading") return <p className="text-gray-600">Loading report…</p>;
  if (load.state === "notFound") {
    return (
      <div className="space-y-4">
        <p>Report not found. Reports are kept for 90 days.</p>
        {back}
      </div>
    );
  }
  if (load.state === "error") {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-red-800">
        <span>The report could not be loaded.</span>
        <button type="button" onClick={fetchReport} className="btn-secondary">
          Retry
        </button>
        {back}
      </div>
    );
  }

  const { report } = load;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Report #{report.formNumber}</h1>
        <div className="flex flex-wrap gap-2">
          <DownloadPdfButton id={report.id} formNumber={report.formNumber} />
          <ResendButton
            id={report.id}
            formNumber={report.formNumber}
            customerEmail={report.customerEmail}
            onResent={(result) => setLoad({ state: "ready", report: { ...report, ...result } })}
          />
          {back}
        </div>
      </div>

      <section className="rounded-lg border border-gray-300 p-4">
        <h2 className="mb-2 text-lg font-semibold">Email</h2>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-gray-600">Sent to</dt>
            <dd className="break-all" data-field="sentTo">
              {report.customerEmail}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-gray-600">Status</dt>
            <dd data-field="status">
              <StatusBadge status={report.emailStatus} />
            </dd>
          </div>
          <div>
            <dt className="text-sm text-gray-600">Times sent</dt>
            <dd data-field="sendCount">{report.sendCount}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-600">First sent</dt>
            <dd data-field="firstSentAt">{when(report.firstSentAt)}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-600">Last sent</dt>
            <dd data-field="lastSentAt">{when(report.lastSentAt)}</dd>
          </div>
          {report.emailStatus === "failed" && report.emailError && (
            <div>
              <dt className="text-sm text-gray-600">Last error</dt>
              <dd className="text-red-800" data-field="emailError">
                {report.emailError}
              </dd>
            </div>
          )}
        </dl>
      </section>

      <ReportFields data={report.formData} />

      <section className="grid grid-cols-1 gap-6 landscape:grid-cols-2">
        {[
          {
            label: `Inspected By — ${report.formData.inspectedBy}`,
            src: report.inspectorSignature,
          },
          { label: "Customer Signature", src: report.customerSignature },
        ].map((s) => (
          <figure key={s.label}>
            <figcaption className="mb-1 font-medium">{s.label}</figcaption>
            {/* eslint-disable-next-line @next/next/no-img-element -- data URL from the API */}
            <img
              src={s.src}
              alt={s.label}
              className="h-44 w-full rounded-md border border-gray-300 bg-white object-contain"
            />
          </figure>
        ))}
      </section>
    </div>
  );
}
