"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { useOnline } from "@/lib/hooks/use-online";
import type { ReportListItem } from "@/lib/report-types";

export type ResendResult = Pick<
  ReportListItem,
  "emailStatus" | "sendCount" | "lastSentAt" | "emailError"
>;

interface ResendButtonProps {
  id: string;
  formNumber: number;
  customerEmail: string;
  onResent: (result: ResendResult) => void;
}

/** Emails the stored PDF again after confirming; disabled without a connection. */
export function ResendButton({ id, formNumber, customerEmail, onResent }: ResendButtonProps) {
  const online = useOnline();
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function resend() {
    const ok = window.confirm(
      `Resend report #${formNumber} to ${customerEmail} with a copy to the company?`,
    );
    if (!ok) return;
    setSending(true);
    setFailed(false);
    try {
      const res = await apiFetch(`/api/reports/${id}/resend`, { method: "POST" });
      if (!res.ok) throw new Error(String(res.status));
      onResent(await res.json());
    } catch {
      setFailed(true);
    }
    setSending(false);
  }

  return (
    <button
      type="button"
      onClick={resend}
      disabled={!online || sending}
      className="btn-secondary whitespace-nowrap"
    >
      {sending ? "Sending…" : failed ? "Resend failed — retry" : "Resend"}
    </button>
  );
}
