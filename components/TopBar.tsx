"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { apiFetch } from "@/lib/api-client";
import { useOnline } from "@/lib/hooks/use-online";

const TABS = [
  {
    href: "/",
    label: "Dashboard",
    active: (p: string) => p === "/" || /^\/reports\/(?!new)/.test(p),
  },
  { href: "/reports/new", label: "New Report", active: (p: string) => p === "/reports/new" },
];

export function TopBar() {
  const pathname = usePathname();
  const online = useOnline();
  const [loggingOut, setLoggingOut] = useState(false);

  async function logOut() {
    setLoggingOut(true);
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    // Full page load so no client state survives the logout.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <CompanyLogo priority className="w-40 sm:w-48" />
          <div className="hidden border-l border-slate-200 pl-3 leading-tight sm:block">
            <span className="block text-sm font-semibold tracking-tight text-slate-900">
              Maintenance Checklist
            </span>
            <span className="block text-xs text-slate-500">Rotary compressors</span>
          </div>
        </div>
        <nav className="order-last flex w-full gap-1 rounded-xl bg-slate-100 p-1 sm:order-none sm:w-auto">
          {TABS.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={tab.active(pathname) ? "page" : undefined}
              className="btn min-h-10 text-slate-600 hover:bg-white/70 hover:text-slate-900 aria-[current=page]:bg-white aria-[current=page]:text-slate-900 aria-[current=page]:shadow-sm"
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          onClick={logOut}
          disabled={loggingOut}
          className="btn-secondary ml-auto"
        >
          Log out
        </button>
      </div>
      {!online && (
        <div
          role="status"
          className="bg-red-600 px-4 py-2 text-center text-sm font-semibold text-white"
        >
          No internet connection. Reconnect to send reports.
        </div>
      )}
    </header>
  );
}
