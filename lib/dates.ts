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

/** Timestamp → "MM/DD/YYYY, h:mm AM" in the app timezone. */
export function formatDateTimeUS(value: string | Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIMEZONE,
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}
