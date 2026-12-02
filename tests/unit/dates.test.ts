import { describe, expect, it } from "vitest";
import { formatDateUS, todayISO } from "@/lib/dates";

describe("dates", () => {
  it("uses the America/New_York date, not UTC", () => {
    // 03:00 UTC on Dec 3 is still Dec 2 in New York
    expect(todayISO(new Date("2026-12-03T03:00:00Z"))).toBe("2026-12-02");
    expect(todayISO(new Date("2026-12-03T06:00:00Z"))).toBe("2026-12-03");
  });

  it("formats as MM/DD/YYYY", () => {
    expect(formatDateUS("2026-01-05")).toBe("01/05/2026");
  });
});
