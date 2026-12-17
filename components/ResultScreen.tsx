"use client";

import Link from "next/link";

export type SubmitResult =
  | { kind: "sent"; formNumber: number; customerEmail: string }
  | { kind: "emailFailed"; formNumber: number }
  | { kind: "notSaved" }
  | { kind: "draftSaved" };

interface ResultScreenProps {
  result: SubmitResult;
  onNewReport: () => void;
  onTryAgain: () => void;
  retrying: boolean;
}

export function ResultScreen({ result, onNewReport, onTryAgain, retrying }: ResultScreenProps) {
  if (result.kind === "notSaved") {
    return (
      <div role="alert" className="card max-w-2xl space-y-4 border-t-4 border-red-500 p-6">
        <h2 className="text-xl font-semibold text-red-700">The report was not sent</h2>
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

  if (result.kind === "draftSaved") {
    return (
      <div className="card max-w-2xl space-y-4 border-t-4 border-blue-500 p-6">
        <h2 className="text-xl font-semibold text-blue-800">Draft saved</h2>
        <p>
          The report is in the Dashboard as a draft. Continue it from there at any time to finish
          it, sign it and send it.
        </p>
        <div className="flex flex-wrap gap-2 pt-2">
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

  const sent = result.kind === "sent";
  return (
    <div
      className={`card max-w-2xl space-y-4 border-t-4 p-6 ${sent ? "border-emerald-500" : "border-amber-500"}`}
    >
      <h2
        className={`flex items-center gap-2 text-xl font-semibold ${sent ? "text-emerald-700" : "text-amber-700"}`}
      >
        <span
          aria-hidden="true"
          className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-white ${sent ? "bg-emerald-500" : "bg-amber-500"}`}
        >
          {sent ? "✓" : "!"}
        </span>
        {sent ? "Report sent" : "Report saved"}
      </h2>
      <p>
        {sent
          ? `Report #${result.formNumber} was sent to ${result.customerEmail} with a copy to the company.`
          : `Report #${result.formNumber} was saved, but the email could not be sent. You can resend it from the Dashboard.`}
      </p>
      <div className="flex flex-wrap gap-2 pt-2">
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
