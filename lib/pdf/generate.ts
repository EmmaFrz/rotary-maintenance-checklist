import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage, type RGB } from "pdf-lib";
import {
  COMPANY_NAME,
  PDF_NUMBER_COLOR,
  PDF_VALUE_COLOR,
  SHOW_CHANGE_IN_PDF,
} from "@/lib/business-rules";
import { formatDateUS } from "@/lib/dates";
import { FORM_FIELDS, needsChange, type FormData } from "@/lib/form-schema";
import {
  CUSTOMER_SIGNATURE,
  FORM_NUMBER,
  INSPECTOR_SIGNATURE,
  LOGO_BOX,
  PAGE,
  STATIC_ITEMS,
  VALUE_BOXES,
  type Align,
  type FontName,
  type SignatureBox,
} from "./layout";
import { fitText } from "./text-fit";

const ASSETS = path.join(process.cwd(), "lib/pdf/assets");
const CHANGE_SIZE = 8;

export interface ReportPdfInput {
  formNumber: number;
  formData: FormData;
  /** PNG bytes of the drawn signatures. */
  inspectorSignature: Uint8Array;
  customerSignature: Uint8Array;
}

export const pdfFileName = (formNumber: number) => `Maintenance-Checklist-${formNumber}.pdf`;

type Color = "black" | "value" | "red";

/** Everything drawn on the page, in top-down coordinates with real measured sizes. */
export type DrawOp =
  | {
      kind: "text";
      text: string;
      x: number;
      y: number;
      size: number;
      width: number;
      font: FontName;
      color: Color;
      /** The value box this text must stay inside, if it is a field value. */
      box?: { x: number; w: number };
    }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; thickness: number }
  | { kind: "rect"; x: number; y: number; w: number; h: number }
  | {
      kind: "image";
      image: "inspector" | "customer" | "logo";
      x: number;
      y: number;
      w: number;
      h: number;
    };

function hex(color: string): RGB {
  const n = parseInt(color.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

const COLORS: Record<Color, RGB> = {
  black: rgb(0, 0, 0),
  value: hex(PDF_VALUE_COLOR),
  red: hex(PDF_NUMBER_COLOR),
};

/** Scales an image into a box without distortion, centered and resting on the box bottom. */
function placeImage(img: { width: number; height: number }, box: SignatureBox) {
  const scale = Math.min(box.w / img.width, box.h / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  return { x: box.x + (box.w - w) / 2, y: box.y + box.h - h, w, h };
}

interface Resources {
  fonts: Record<FontName, PDFFont>;
  images: Partial<Record<"inspector" | "customer" | "logo", PDFImage>>;
}

/** Computes every draw operation of the report page. Exported for layout tests. */
export function planPage(input: ReportPdfInput, { fonts, images }: Resources) {
  const ops: DrawOp[] = [];
  const truncated: string[] = [];

  const text = (
    t: string,
    x: number,
    y: number,
    size: number,
    font: FontName,
    color: Color,
    align: Align = "left",
    box?: { x: number; w: number },
  ) => {
    const width = fonts[font].widthOfTextAtSize(t, size);
    const left = align === "right" ? x - width : align === "center" ? x - width / 2 : x;
    ops.push({ kind: "text", text: t, x: left, y, size, width, font, color, box });
  };

  for (const item of STATIC_ITEMS) {
    if (item.kind === "text")
      text(item.text, item.x, item.y, item.size, item.font, "black", item.align);
    else ops.push(item);
  }

  text(
    String(input.formNumber),
    FORM_NUMBER.x,
    FORM_NUMBER.y,
    FORM_NUMBER.size,
    "bold",
    "red",
    "right",
  );

  if (images.logo) ops.push({ kind: "image", image: "logo", ...placeImage(images.logo, LOGO_BOX) });

  const measure = (t: string, size: number) => fonts.regular.widthOfTextAtSize(t, size);
  for (const field of FORM_FIELDS) {
    const box = VALUE_BOXES[field.id];
    if (box.underline) {
      for (let i = 0; i < box.lines; i++) {
        const y = box.y + i * box.lineGap + 2;
        ops.push({ kind: "line", x1: box.x, y1: y, x2: box.x + box.w, y2: y, thickness: 0.5 });
      }
    }

    const raw = input.formData[field.id];
    const value = field.type === "date" ? formatDateUS(raw) : raw;
    const showChange = SHOW_CHANGE_IN_PDF && needsChange(field, raw);
    const changeWidth = showChange ? fonts.bold.widthOfTextAtSize("CHANGE", CHANGE_SIZE) + 6 : 0;
    const inner = { x: box.x + 2, w: box.w - 4 };
    const fitted = fitText(value, measure, {
      width: inner.w - changeWidth,
      lines: box.lines,
      maxSize: box.maxSize,
      minSize: box.minSize,
    });
    if (fitted.truncated) truncated.push(field.id);
    fitted.lines.forEach((line, i) =>
      text(line, inner.x, box.y + i * box.lineGap, fitted.size, "regular", "value", "left", inner),
    );
    if (showChange) {
      const after = inner.x + measure(fitted.lines[0], fitted.size) + 6;
      text("CHANGE", after, box.y, CHANGE_SIZE, "bold", "red", "left", inner);
    }
  }

  if (images.inspector) {
    ops.push({
      kind: "image",
      image: "inspector",
      ...placeImage(images.inspector, INSPECTOR_SIGNATURE),
    });
  }
  if (images.customer) {
    ops.push({
      kind: "image",
      image: "customer",
      ...placeImage(images.customer, CUSTOMER_SIGNATURE),
    });
  }

  return { ops, truncated };
}

async function loadResources(doc: PDFDocument, input: ReportPdfInput): Promise<Resources> {
  doc.registerFontkit(fontkit);
  const font = (name: string) =>
    doc.embedFont(readFileSync(path.join(ASSETS, name)), { subset: true });
  const logoPath = path.join(ASSETS, "logo.png");
  return {
    fonts: {
      regular: await font("NotoSans-Regular.ttf"),
      bold: await font("NotoSans-Bold.ttf"),
      italic: await font("NotoSans-Italic.ttf"),
    },
    images: {
      inspector: await doc.embedPng(input.inspectorSignature),
      customer: await doc.embedPng(input.customerSignature),
      logo: existsSync(logoPath) ? await doc.embedPng(readFileSync(logoPath)) : undefined,
    },
  };
}

/** Builds the one-page Letter PDF of a report, redrawn in vectors like the paper form. */
export async function generateReportPdf(input: ReportPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const resources = await loadResources(doc, input);
  const { ops, truncated } = planPage(input, resources);
  if (truncated.length > 0) {
    // Field ids only: never log personal data.
    console.warn(`PDF #${input.formNumber}: truncated fields: ${truncated.join(", ")}`);
  }

  doc.setTitle(`Maintenance Checklist ${input.formNumber}`);
  doc.setAuthor(COMPANY_NAME);
  const page = doc.addPage([PAGE.width, PAGE.height]);
  const fromTop = (y: number) => PAGE.height - y;

  for (const op of ops) {
    if (op.kind === "text") {
      page.drawText(op.text, {
        x: op.x,
        y: fromTop(op.y),
        size: op.size,
        font: resources.fonts[op.font],
        color: COLORS[op.color],
      });
    } else if (op.kind === "line") {
      page.drawLine({
        start: { x: op.x1, y: fromTop(op.y1) },
        end: { x: op.x2, y: fromTop(op.y2) },
        thickness: op.thickness,
      });
    } else if (op.kind === "rect") {
      page.drawRectangle({
        x: op.x,
        y: fromTop(op.y + op.h),
        width: op.w,
        height: op.h,
        borderColor: COLORS.black,
        borderWidth: 1,
      });
    } else {
      page.drawImage(resources.images[op.image]!, {
        x: op.x,
        y: fromTop(op.y + op.h),
        width: op.w,
        height: op.h,
      });
    }
  }

  return doc.save();
}

/** Test helper: the draw plan of a report, with the real embedded fonts. */
export async function planReportPdf(input: ReportPdfInput) {
  const doc = await PDFDocument.create();
  return planPage(input, await loadResources(doc, input));
}
