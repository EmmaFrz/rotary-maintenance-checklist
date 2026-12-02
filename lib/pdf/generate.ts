import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import { COMPANY_NAME, PDF_NUMBER_COLOR, PDF_VALUE_COLOR } from "@/lib/business-rules";
import { formatDateUS } from "@/lib/dates";
import { FORM_FIELDS, type FormData } from "@/lib/form-schema";
import {
  FORM_NUMBER,
  LOGO_BOX,
  PAGE,
  STATIC_ITEMS,
  VALUE_BOXES,
  type FontName,
  type ValueBox,
} from "./layout";

const ASSETS = path.join(process.cwd(), "lib/pdf/assets");
const VALUE_SIZE = 10;

export interface ReportPdfInput {
  formNumber: number;
  formData: FormData;
}

export const pdfFileName = (formNumber: number) => `Maintenance-Checklist-${formNumber}.pdf`;

function hex(color: string): RGB {
  const n = parseInt(color.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Converts a top-down y (layout) to pdf-lib's bottom-up y. */
const fromTop = (y: number) => PAGE.height - y;

function drawText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  font: PDFFont,
  size: number,
  color: RGB,
  align: "left" | "right" | "center" = "left",
) {
  const width = font.widthOfTextAtSize(text, size);
  const left = align === "right" ? x - width : align === "center" ? x - width / 2 : x;
  page.drawText(text, { x: left, y: fromTop(y), font, size, color });
}

function drawBlankLines(page: PDFPage, box: ValueBox) {
  if (!box.underline) return;
  for (let i = 0; i < box.lines; i++) {
    const y = fromTop(box.y + i * box.lineGap + 2);
    page.drawLine({ start: { x: box.x, y }, end: { x: box.x + box.w, y }, thickness: 0.5 });
  }
}

/** Builds the one-page Letter PDF of a report, redrawn in vectors like the paper form. */
export async function generateReportPdf(input: ReportPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const fontFile = (name: string) => readFileSync(path.join(ASSETS, name));
  const fonts: Record<FontName, PDFFont> = {
    regular: await doc.embedFont(fontFile("NotoSans-Regular.ttf"), { subset: true }),
    bold: await doc.embedFont(fontFile("NotoSans-Bold.ttf"), { subset: true }),
    italic: await doc.embedFont(fontFile("NotoSans-Italic.ttf"), { subset: true }),
  };
  const black = rgb(0, 0, 0);
  const valueColor = hex(PDF_VALUE_COLOR);

  doc.setTitle(`Maintenance Checklist ${input.formNumber}`);
  doc.setAuthor(COMPANY_NAME);

  const page = doc.addPage([PAGE.width, PAGE.height]);

  for (const item of STATIC_ITEMS) {
    if (item.kind === "text") {
      drawText(page, item.text, item.x, item.y, fonts[item.font], item.size, black, item.align);
    } else if (item.kind === "line") {
      page.drawLine({
        start: { x: item.x1, y: fromTop(item.y1) },
        end: { x: item.x2, y: fromTop(item.y2) },
        thickness: item.thickness,
      });
    } else {
      page.drawRectangle({
        x: item.x,
        y: fromTop(item.y + item.h),
        width: item.w,
        height: item.h,
        borderColor: black,
        borderWidth: 1,
      });
    }
  }

  // Form number: red, top right, no leading zeros
  drawText(
    page,
    String(input.formNumber),
    FORM_NUMBER.x,
    FORM_NUMBER.y,
    fonts.bold,
    FORM_NUMBER.size,
    hex(PDF_NUMBER_COLOR),
    "right",
  );

  // Logo: reserved space; drawn only if lib/pdf/assets/logo.png exists
  const logoPath = path.join(ASSETS, "logo.png");
  if (existsSync(logoPath)) {
    const logo = await doc.embedPng(readFileSync(logoPath));
    const { width, height } = logo.scaleToFit(LOGO_BOX.w, LOGO_BOX.h);
    page.drawImage(logo, {
      x: LOGO_BOX.x + (LOGO_BOX.w - width) / 2,
      y: fromTop(LOGO_BOX.y + (LOGO_BOX.h + height) / 2),
      width,
      height,
    });
  }

  for (const field of FORM_FIELDS) {
    const box = VALUE_BOXES[field.id];
    drawBlankLines(page, box);
    const raw = input.formData[field.id];
    const value = field.type === "date" ? formatDateUS(raw) : raw;
    drawText(page, value, box.x + 2, box.y, fonts.regular, VALUE_SIZE, valueColor);
  }

  return doc.save();
}
