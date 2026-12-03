"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "@/components/BrandMark";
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
    <header className="sticky top-0 z-20 bg-slate-900 text-white shadow-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <BrandMark />
          <div className="leading-tight">
            <span className="block text-base font-semibold tracking-tight">
              Maintenance Checklist
            </span>
            <span className="block text-xs text-slate-400">Rotary compressors</span>
          </div>
        </div>
        <nav className="flex gap-1 rounded-xl bg-white/5 p-1">
          {TABS.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={tab.active(pathname) ? "page" : undefined}
              className="btn min-h-10 text-slate-300 hover:bg-white/10 hover:text-white aria-[current=page]:bg-white aria-[current=page]:text-slate-900 aria-[current=page]:shadow-sm"
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          onClick={logOut}
          disabled={loggingOut}
          className="btn ml-auto text-slate-300 ring-1 ring-white/15 ring-inset hover:bg-white/10 hover:text-white"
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
