import { describe, expect, it } from "vitest";
import { fitText, wrap } from "@/lib/pdf/text-fit";

// Fake monospace font: every character is 0.5 × size wide.
const measure = (t: string, size: number) => t.length * size * 0.5;

describe("fitText", () => {
  it("keeps 10 pt when the text fits", () => {
    expect(fitText("hello", measure, { width: 100, lines: 1, maxSize: 10, minSize: 7 })).toEqual({
      lines: ["hello"],
      size: 10,
      truncated: false,
    });
  });

  it("shrinks down to the minimum size before cutting", () => {
    // 24 chars: 120 pt at 10 pt, 84 pt at 7 pt
    const fitted = fitText("a".repeat(24), measure, {
      width: 90,
      lines: 1,
      maxSize: 10,
      minSize: 7,
    });
    expect(fitted.size).toBeLessThan(10);
    expect(fitted.size).toBeGreaterThanOrEqual(7);
    expect(fitted.truncated).toBe(false);
  });

  it("cuts with an ellipsis when even the minimum size does not fit", () => {
    const fitted = fitText("a".repeat(40), measure, {
      width: 70,
      lines: 1,
      maxSize: 10,
      minSize: 7,
    });
    expect(fitted.truncated).toBe(true);
    expect(fitted.size).toBe(7);
    expect(fitted.lines[0].endsWith("…")).toBe(true);
    expect(measure(fitted.lines[0], 7)).toBeLessThanOrEqual(70);
  });

  it("wraps into the allowed lines", () => {
    const fitted = fitText("one two three four", measure, {
      width: 40,
      lines: 2,
      maxSize: 10,
      minSize: 7,
    });
    expect(fitted.lines.length).toBeLessThanOrEqual(2);
    expect(fitted.truncated).toBe(false);
  });

  it("keeps line breaks typed by the user", () => {
    expect(wrap("first\nsecond", measure, 10, 500)).toEqual(["first", "second"]);
  });

  it("breaks words longer than the line", () => {
    const lines = wrap("x".repeat(30), measure, 10, 50);
    expect(lines.every((l) => measure(l, 10) <= 50)).toBe(true);
    expect(lines.join("")).toBe("x".repeat(30));
  });
});
