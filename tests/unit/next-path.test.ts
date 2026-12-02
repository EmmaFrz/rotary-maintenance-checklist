import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/auth/next-path";

describe("safeNextPath", () => {
  it("keeps relative paths", () => {
    expect(safeNextPath("/reports/new")).toBe("/reports/new");
    expect(safeNextPath("/reports/abc?x=1")).toBe("/reports/abc?x=1");
  });

  it.each([undefined, null, "", "https://evil.example", "//evil.example", "/login", ["/a"]])(
    "falls back to / for %j",
    (v) => expect(safeNextPath(v as string)).toBe("/"),
  );
});
