"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api-client";

/** Downloads the stored PDF through apiFetch, so an expired session goes to the login page. */
export function DownloadPdfButton({ id, formNumber }: { id: string; formNumber: number }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const res = await apiFetch(`/api/reports/${id}/pdf`);
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `Maintenance-Checklist-${formNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      className="btn-secondary whitespace-nowrap"
      title={failed ? "The PDF could not be downloaded. Try again." : undefined}
    >
      {failed ? "Download failed — retry" : "Download PDF"}
    </button>
  );
}
