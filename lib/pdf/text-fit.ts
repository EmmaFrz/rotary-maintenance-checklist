// Fits a value into its space on the PDF (SPEC 10.3): shrink the font, wrap into the allowed
// lines and, only as a last resort, cut with "…".

export type Measure = (text: string, size: number) => number;

export interface FitOptions {
  width: number;
  lines: number;
  maxSize: number;
  minSize: number;
}

export interface Fitted {
  lines: string[];
  size: number;
  truncated: boolean;
}

const STEP = 0.5;
const ELLIPSIS = "…";

/** Greedy word wrap; words wider than the line are broken by characters. */
export function wrap(text: string, measure: Measure, size: number, width: number): string[] {
  const out: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate, size) <= width) {
        line = candidate;
        continue;
      }
      if (line) out.push(line);
      line = word;
      while (measure(line, size) > width) {
        let cut = line.length - 1;
        while (cut > 1 && measure(line.slice(0, cut), size) > width) cut--;
        out.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    out.push(line);
  }
  return out;
}

function ellipsize(text: string, measure: Measure, size: number, width: number): string {
  let s = text;
  while (s && measure(s + ELLIPSIS, size) > width) s = s.slice(0, -1);
  return s.trimEnd() + ELLIPSIS;
}

export function fitText(text: string, measure: Measure, opts: FitOptions): Fitted {
  const clean = text.replace(/\r\n?/g, "\n").trim();
  for (let size = opts.maxSize; size >= opts.minSize; size -= STEP) {
    const lines = wrap(clean, measure, size, opts.width);
    if (lines.length <= opts.lines) return { lines, size, truncated: false };
  }
  const size = opts.minSize;
  const all = wrap(clean, measure, size, opts.width);
  const kept = all.slice(0, opts.lines);
  const rest = all.slice(opts.lines - 1).join(" ");
  kept[opts.lines - 1] = ellipsize(rest, measure, size, opts.width);
  return { lines: kept, size, truncated: true };
}
