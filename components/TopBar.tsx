"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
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
    <header className="sticky top-0 z-10 border-b border-gray-300 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <span className="text-lg font-semibold">Maintenance Checklist</span>
        <nav className="flex gap-1">
          {TABS.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={tab.active(pathname) ? "page" : undefined}
              className="btn aria-[current=page]:bg-blue-100 aria-[current=page]:text-blue-900"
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
        <div role="status" className="bg-red-700 px-4 py-2 text-center font-medium text-white">
          No internet connection. Reconnect to send reports.
        </div>
      )}
    </header>
  );
}
