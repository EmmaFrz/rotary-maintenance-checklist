import { COMPANY_CONTACT, PDF_FOOTER } from "@/lib/business-rules";
import { FORM_FIELDS, type FieldId } from "@/lib/form-schema";

// Letter page, drawn top-down: every `y` here is the distance from the TOP edge in points.
// Text `y` values are baselines. The layout follows the photo of the paper form (SPEC 10.2).

export const PAGE = { width: 612, height: 792 };
export const MARGIN = 36;
const RIGHT = PAGE.width - MARGIN; // 576

export type FontName = "regular" | "bold" | "italic";
export type Align = "left" | "right" | "center";

export type StaticItem =
  | { kind: "text"; text: string; x: number; y: number; size: number; font: FontName; align: Align }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; thickness: number }
  | { kind: "rect"; x: number; y: number; w: number; h: number };

/** Where a value is written: `lines` baselines starting at `y`, each `lineGap` apart. */
export interface ValueBox {
  x: number;
  y: number;
  w: number;
  lines: number;
  lineGap: number;
  /** Draw an underline below each line (the blanks of the paper form). */
  underline: boolean;
  /** Font size range for fitting the value (SPEC 10.3). */
  maxSize: number;
  minSize: number;
}

/** Signature image area: the PNG is scaled into it and sits on its bottom edge. */
export interface SignatureBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const LABEL_SIZE = 9;
const label = (id: FieldId) => FORM_FIELDS.find((f) => f.id === id)!.label;

const items: StaticItem[] = [];
const boxes = {} as Record<FieldId, ValueBox>;

function text(
  t: string,
  x: number,
  y: number,
  opts: { size?: number; font?: FontName; align?: Align } = {},
) {
  items.push({
    kind: "text",
    text: t,
    x,
    y,
    size: opts.size ?? LABEL_SIZE,
    font: opts.font ?? "regular",
    align: opts.align ?? "left",
  });
}

const hline = (x1: number, x2: number, y: number, thickness = 0.75) =>
  items.push({ kind: "line", x1, y1: y, x2, y2: y, thickness });
const vline = (x: number, y1: number, y2: number) =>
  items.push({ kind: "line", x1: x, y1, x2: x, y2, thickness: 1 });

/** A value blank: underlined from x to x+w, baseline y. */
function blank(id: FieldId, x: number, y: number, w: number, lines = 1, lineGap = 14, minSize = 7) {
  boxes[id] = { x, y, w, lines, lineGap, underline: true, maxSize: 10, minSize };
}

/** A labelled blank on one row: "Label  ________". */
function row(
  id: FieldId,
  x: number,
  y: number,
  labelW: number,
  right: number,
  t: string = label(id),
) {
  text(t, x, y);
  blank(id, x + labelW, y, right - x - labelW);
}

// ---- Letterhead: number, company logo, title, contact -------------------------------------
export const FORM_NUMBER = { x: RIGHT, y: 36, size: 16 };
// lib/pdf/assets/logo.png carries the company name and "Parts & Service!!!" (about 5.3:1).
export const LOGO_BOX = { x: MARGIN, y: 46, w: 270, h: 52 };

const TITLE_X = 330;
text("Maintenance Checklist - ROTARY", TITLE_X, 72, { size: 15, font: "bold" });
hline(TITLE_X, RIGHT, 76, 1);
hline(TITLE_X, RIGHT, 79, 1);
text(COMPANY_CONTACT, RIGHT, 96, { align: "right" });

// ---- Customer and machine -----------------------------------------------------------------
const HDR_LABEL_W = 104;
const HDR_LEFT_END = 342; // Customer Name needs ~196 pt for 60 characters at 7 pt
row("inspectionDate", MARGIN, 124, HDR_LABEL_W, HDR_LEFT_END, `${label("inspectionDate")}:`);
row("customerName", MARGIN, 142, HDR_LABEL_W, HDR_LEFT_END, `${label("customerName")}:`);
text(`${label("customerAddress")}:`, MARGIN, 160);
blank("customerAddress", MARGIN + HDR_LABEL_W, 160, RIGHT - MARGIN - HDR_LABEL_W, 2, 16);
row("contactPerson", MARGIN, 194, HDR_LABEL_W, RIGHT, `${label("contactPerson")}:`);
row("brandModel", 350, 124, 68, RIGHT, `${label("brandModel")}:`);
row("serialNo", 350, 142, 68, RIGHT, `${label("serialNo")}:`);

// ---- Inspections box ----------------------------------------------------------------------
const BOX_TOP = 208;
const BOX_BOTTOM = 474;
const MID = 306;
items.push({ kind: "rect", x: MARGIN, y: BOX_TOP, w: RIGHT - MARGIN, h: BOX_BOTTOM - BOX_TOP });
vline(MID, BOX_TOP, BOX_BOTTOM);

// Left: General Inspections
const L = MARGIN + 6;
const L_VALUE_X = 190;
const L_RIGHT = MID - 8;
text("General Inspections", L, BOX_TOP + 14, { size: 11, font: "bold" });
const generalRows: (FieldId | "press")[] = [
  "totalRunningHours",
  "press",
  "airendDischargeTemp",
  "oilFilterPressDrop",
  "separatorPressDrop",
  "inletAirFilter",
  "coolantLevel",
  "cleanScavengeOrificeScreen",
  "roomAmbientTemp",
  "motorGrease",
  "cleanOilAirRadiator",
];
generalRows.forEach((id, i) => {
  const y = BOX_TOP + 36 + i * 21;
  if (id === "press") {
    // Off Line and On Line share one row on paper: "off / on"
    text("Press (Off Line/On Line)", L, y);
    const half = (L_RIGHT - L_VALUE_X - 10) / 2;
    blank("pressOffLine", L_VALUE_X, y, half);
    text("/", L_VALUE_X + half + 3, y, { size: 10 });
    blank("pressOnLine", L_VALUE_X + half + 10, y, half);
  } else {
    row(id, L, y, L_VALUE_X - L, L_RIGHT);
  }
});

// Right: Electrical, Diagnostic, Dryer, Inline Filter
const R = MID + 6;
const R_VALUE_X = 446;
const R_RIGHT = RIGHT - 8;
text("Electrical Inspection", R, BOX_TOP + 14, { size: 11, font: "bold" });
text("POWER INPUT", R_RIGHT, BOX_TOP + 14, { align: "right" });
blank("powerInput", R_VALUE_X, BOX_TOP + 32, R_RIGHT - R_VALUE_X);
row("voltageFullLoad", R, BOX_TOP + 50, R_VALUE_X - R, R_RIGHT);
// Motor Amp: one blank per line, as on paper: "Motor Amp  L1 ___  L2 ___  L3 ___"
text("Motor Amp", R, BOX_TOP + 68);
const AMP_START = R + 52;
const AMP_SEG = (R_RIGHT - AMP_START) / 3;
(["motorAmpL1", "motorAmpL2", "motorAmpL3"] as const).forEach((id, k) => {
  const x = AMP_START + k * AMP_SEG;
  text(`L${k + 1}`, x, BOX_TOP + 68);
  blank(id, x + 12, BOX_TOP + 68, AMP_SEG - 16);
});
hline(MID, RIGHT, BOX_TOP + 76);

text("Diagnostic Inspections", R, BOX_TOP + 90, { size: 11, font: "bold" });
text("FLUID", R, BOX_TOP + 106, { font: "bold" });
row("coolantType", R + 8, BOX_TOP + 124, R_VALUE_X - R - 8, R_RIGHT, `o  ${label("coolantType")}`);
hline(MID, RIGHT, BOX_TOP + 132);

text("Dryer Inspection", R, BOX_TOP + 146, { size: 11, font: "bold" });
row("dewpoint", R, BOX_TOP + 164, R_VALUE_X - R, R_RIGHT);
row("blowOutCondenserCoils", R, BOX_TOP + 182, R_VALUE_X - R, R_RIGHT);
row("dryerDrain", R, BOX_TOP + 200, R_VALUE_X - R, R_RIGHT);
hline(MID, RIGHT, BOX_TOP + 208);

text("Inline Filter", R, BOX_TOP + 222, { size: 11, font: "bold" });
row("inlineFilterConditions", R, BOX_TOP + 244, 48, R + 136);
row("inlineFilterDrain", R + 142, BOX_TOP + 244, 28, R_RIGHT);

// ---- NOTE (printed as on paper, with the missing ")" fixed) -------------------------------
text("NOTE:", MARGIN, 492, { font: "bold" });
text("Oil Filter Press Drop (PSI) Greater than 25 psi (CHANGE)", MARGIN, 506);
text("Separator Press Drop (PSI) Greater than 9-12 psi (CHANGE)", MARGIN, 520);

// ---- Comments: 8 ruled lines --------------------------------------------------------------
text(label("comments"), MARGIN, 542, { size: 11, font: "bold" });
blank("comments", MARGIN, 560, RIGHT - MARGIN, 8, 14, 8);

// ---- Signatures ---------------------------------------------------------------------------
const SIG_LINE_Y = 724;
const SIG_H = 55;
const SIG_W = 200;

text("Inspected By :", MARGIN, SIG_LINE_Y); // paper says "Inspectied"; fixed (SPEC 10.2)
export const INSPECTOR_SIGNATURE: SignatureBox = {
  x: 104,
  y: SIG_LINE_Y - SIG_H,
  w: SIG_W,
  h: SIG_H,
};
hline(104, 104 + SIG_W, SIG_LINE_Y + 2);
// Technician name under the signature, 8 pt
boxes.inspectedBy = {
  x: 104,
  y: SIG_LINE_Y + 12,
  w: SIG_W,
  lines: 1,
  lineGap: 0,
  underline: false,
  maxSize: 8,
  minSize: 7,
};

text("Customer Signature:", 330, SIG_LINE_Y);
export const CUSTOMER_SIGNATURE: SignatureBox = {
  x: 420,
  y: SIG_LINE_Y - SIG_H,
  w: RIGHT - 420,
  h: SIG_H,
};
hline(420, RIGHT, SIG_LINE_Y + 2);

// ---- Footer -------------------------------------------------------------------------------
text(PDF_FOOTER, PAGE.width / 2, 766, { size: 8, align: "center" });

export const STATIC_ITEMS: readonly StaticItem[] = items;
export const VALUE_BOXES: Readonly<Record<FieldId, ValueBox>> = boxes;
