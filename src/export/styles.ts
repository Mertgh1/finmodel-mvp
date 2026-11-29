import type ExcelJS from "exceljs";

/**
 * Presentation standards for the exported workbook: a calm, modern banking style.
 * Blue text on a pale-yellow fill = an input you can change; black = a formula on the same
 * sheet; green = a link to another sheet.
 */

export const FONT_NAME = "Calibri";
export const FONT_SIZE = 10;

export const COLORS = {
  input: "FF0000FF", // hardcoded inputs
  inputFill: "FFFFF8DC",
  formula: "FF000000", // same-sheet formulas
  link: "FF008000", // cross-sheet links
  navy: "FF1B2A41",
  accent: "FF2F6FDE",
  white: "FFFFFFFF",
  sectionFill: "FFE8EEF7",
  columnsFill: "FFF3F5F9",
  monthNumberFill: "FFF4F5F7",
  muted: "FF7F7F7F",
  rule: "FFBFC7D5",
  good: "FF1E8E3E",
  goodFill: "FFE6F4EA",
  bad: "FFC5221F",
  badFill: "FFFCE8E6",
} as const;

export type NumberFormat =
  | "currency" | "currency2" | "percent" | "number" | "headcount" | "integer" | "multiple" | "date" | "text";

export const NUM_FMT: Record<NumberFormat, string> = {
  currency: '#,##0;(#,##0);"-"',
  currency2: '#,##0.00;(#,##0.00);"-"',
  percent: "0.0%",
  number: '#,##0;(#,##0);"-"',
  headcount: '#,##0.0;(#,##0.0);"-"',
  integer: "0",
  multiple: '0.00"x"',
  date: "mmm-yy",
  text: "@",
};

export function font(overrides: Partial<ExcelJS.Font> = {}): Partial<ExcelJS.Font> {
  return { name: FONT_NAME, size: FONT_SIZE, color: { argb: COLORS.formula }, ...overrides };
}

export function solidFill(argb: string): ExcelJS.Fill {
  return { type: "pattern", pattern: "solid", fgColor: { argb } };
}

/** Font colour for a formula: green if it pulls from another sheet, black otherwise. */
export function formulaColor(formula: string): string {
  return formula.includes("!") ? COLORS.link : COLORS.formula;
}

export const MAJOR_TOTAL_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: COLORS.formula } },
  bottom: { style: "double", color: { argb: COLORS.formula } },
};

export const SUBTOTAL_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: COLORS.rule } },
};

export const INPUT_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "hair", color: { argb: COLORS.rule } },
  bottom: { style: "hair", color: { argb: COLORS.rule } },
  left: { style: "hair", color: { argb: COLORS.rule } },
  right: { style: "hair", color: { argb: COLORS.rule } },
};

const intFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const dec1Fmt = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dec2Fmt = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Approximate rendered width (characters) of a value under a number format, for auto-fit. */
export function displayLength(value: unknown, fmt: NumberFormat): number {
  if (value instanceof Date) return 6;
  if (typeof value === "string") return value.length;
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  const abs = Math.abs(value);
  const parens = value < 0 ? 2 : 0;
  switch (fmt) {
    case "percent":
      return (abs * 100).toFixed(1).length + 1 + (value < 0 ? 1 : 0);
    case "currency2":
      return abs < 0.005 ? 1 : dec2Fmt.format(abs).length + parens;
    case "headcount":
      return abs < 0.05 ? 1 : dec1Fmt.format(abs).length + parens;
    case "multiple":
      return abs.toFixed(2).length + 1;
    case "integer":
      return String(Math.round(value)).length;
    case "date":
      return 6;
    default:
      return abs < 0.5 ? 1 : intFmt.format(abs).length + parens;
  }
}
