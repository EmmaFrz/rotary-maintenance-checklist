"use client";

import Link from "next/link";

export type SubmitResult =
  | { kind: "sent"; formNumber: number; customerEmail: string }
  | { kind: "emailFailed"; formNumber: number }
  | { kind: "notSaved" };

interface ResultScreenProps {
  result: SubmitResult;
  onNewReport: () => void;
  onTryAgain: () => void;
  retrying: boolean;
}

export function ResultScreen({ result, onNewReport, onTryAgain, retrying }: ResultScreenProps) {
  if (result.kind === "notSaved") {
    return (
      <div role="alert" className="space-y-4 rounded-lg border border-red-300 bg-red-50 p-6">
        <h2 className="text-xl font-semibold text-red-800">The report was not sent</h2>
        <p>
          Something went wrong and the report was not saved. Your data and signatures are kept.
          Check your internet connection and try again.
        </p>
        <button type="button" onClick={onTryAgain} disabled={retrying} className="btn-primary">
          {retrying ? "Sending…" : "Try again"}
        </button>
      </div>
    );
  }

  const sent = result.kind === "sent";
  return (
    <div
      className={`space-y-4 rounded-lg border p-6 ${sent ? "border-green-300 bg-green-50" : "border-amber-300 bg-amber-50"}`}
    >
      <h2 className="text-xl font-semibold">{sent ? "Report sent" : "Report saved"}</h2>
      <p>
        {sent
          ? `Report #${result.formNumber} was sent to ${result.customerEmail} with a copy to the company.`
          : `Report #${result.formNumber} was saved, but the email could not be sent. You can resend it from the Dashboard.`}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onNewReport} className="btn-primary">
          New Report
        </button>
        <Link href="/" className="btn-secondary">
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
