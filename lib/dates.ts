import { APP_TIMEZONE } from "@/lib/business-rules";

/** Today's date (YYYY-MM-DD) in the app timezone. */
export function todayISO(now = new Date()): string {
  // en-CA formats dates as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIMEZONE }).format(now);
}

/** YYYY-MM-DD → MM/DD/YYYY (SPEC AC-19). */
export function formatDateUS(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${m}/${d}/${y}`;
}
