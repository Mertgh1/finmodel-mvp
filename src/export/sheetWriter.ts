import type ExcelJS from "exceljs";
import { GRID } from "./cellRegistry";
import type { CellSpec, LineRow, SheetPlan } from "./layout";
import {
  COLORS, displayLength, font, formulaColor, MAJOR_TOTAL_BORDER, NUM_FMT, type NumberFormat,
  solidFill, SUBTOTAL_BORDER,
} from "./styles";

export interface WriteOptions {
  /** Horizon in months (36, 48 or 60). */
  months: number;
  /** Store each formula's engine-computed result so viewers that don't recalc show values. */
  cacheResults: boolean;
  /** Row-3 date header and row-4 month-number cells for monthly sheets (C…AL). */
  dateHeader: (m: number) => CellSpec;
  monthNumber: (m: number) => CellSpec;
  currencyLabel: string;
}

/** Renders a SheetPlan with IB styling, freeze panes and auto-fit column widths. */
export function writeSheet(ws: ExcelJS.Worksheet, plan: SheetPlan, opts: WriteOptions): void {
  const monthly = plan.layout === "monthly";
  const colCount = monthly ? GRID.firstMonthCol + opts.months : 1 + plan.headers.length;
  const widths = new Array<number>(colCount).fill(0);

  const put = (row: number, col: number, spec: CellSpec | undefined, fmt: NumberFormat, f: Partial<ExcelJS.Font> = {}, fit = true) => {
    if (!spec) return;
    const cell = ws.getCell(row, col + 1);
    let color: string = COLORS.formula;
    let shown: unknown;
    if ("formula" in spec) {
      cell.value = opts.cacheResults ? { formula: spec.formula, result: spec.result } : { formula: spec.formula };
      color = formulaColor(spec.formula);
      shown = spec.result;
    } else if ("input" in spec) {
      cell.value = spec.input;
      color = COLORS.input;
      shown = spec.input;
    } else {
      cell.value = spec.text;
      color = COLORS.muted;
      shown = spec.text;
      f = { italic: true, ...f };
    }
    if (!("text" in spec)) cell.numFmt = NUM_FMT[fmt];
    // Explicit colours (e.g. white header text) win over the input/formula/link convention.
    cell.font = font({ ...f, color: f.color ?? { argb: color } });
    cell.alignment = { horizontal: "text" in spec ? "left" : "right" };
    if (fit) widths[col] = Math.max(widths[col], displayLength(shown, fmt) * (f.bold ? 1.1 : 1));
  };

  const band = (row: number, fill: string, fontSpec: Partial<ExcelJS.Font>) => {
    for (let c = 0; c < colCount; c++) {
      const cell = ws.getCell(row, c + 1);
      cell.fill = solidFill(fill);
      cell.font = font(fontSpec);
    }
  };

  // Rows 1–2: title banner + subtitle
  band(GRID.titleRow, COLORS.navy, { bold: true, size: 12, color: { argb: COLORS.white } });
  ws.getCell(GRID.titleRow, 1).value = plan.title;
  ws.getRow(GRID.titleRow).height = 20;
  ws.getCell(GRID.subtitleRow, 1).value = plan.subtitle;
  ws.getCell(GRID.subtitleRow, 1).font = font({ italic: true, size: 9, color: { argb: COLORS.muted } });

  // Row 3: navy column headers. Row 4: month numbers / period-end dates.
  const headerFont = { bold: true, color: { argb: COLORS.white } };
  band(GRID.dateRow, COLORS.navy, headerFont);
  band(GRID.monthNumberRow, COLORS.monthNumberFill, { size: 9, color: { argb: COLORS.muted } });
  ws.getCell(GRID.dateRow, 1).value = `(${opts.currencyLabel})`;
  const subFont = { size: 9, color: { argb: COLORS.muted } };
  if (monthly) {
    ws.getCell(GRID.monthNumberRow, 1).value = "Month #";
    ws.getCell(GRID.dateRow, 2).value = plan.headers[0];
    for (let m = 0; m < opts.months; m++) {
      put(GRID.dateRow, GRID.firstMonthCol + m, opts.dateHeader(m), "date", headerFont);
      put(GRID.monthNumberRow, GRID.firstMonthCol + m, opts.monthNumber(m), "integer", subFont);
    }
  } else {
    ws.getCell(GRID.monthNumberRow, 1).value = "Period ending";
    plan.headers.forEach((h, i) => {
      put(GRID.dateRow, 1 + i, { text: h }, "text", { ...headerFont, italic: false });
      ws.getCell(GRID.dateRow, 2 + i).alignment = { horizontal: "right" };
      put(GRID.monthNumberRow, 1 + i, plan.subHeader?.[i], "date", subFont);
    });
  }
  for (const r of [GRID.dateRow, GRID.monthNumberRow]) ws.getCell(r, 2).alignment = { horizontal: "right" };

  // Data rows
  plan.rows.forEach((row, i) => {
    const r = GRID.firstDataRow + i;
    if (row.kind === "blank") return;
    if (row.kind === "section") {
      band(r, COLORS.sectionFill, { bold: true, size: 11 });
      ws.getCell(r, 1).value = row.label;
      return;
    }
    const labelCell = ws.getCell(r, 1);
    labelCell.value = row.label;
    if (row.kind === "subheader") {
      labelCell.font = font({ bold: true });
      put(r, 1, row.note ? { text: row.note } : undefined, "text", {}, false);
      widths[0] = Math.max(widths[0], row.label.length * 1.1);
      return;
    }
    writeLine(ws, row, r, monthly ? opts.months : 0, colCount, put, widths);
  });

  // Auto-fit with padding so numbers never render as ###
  const minWidth = (c: number) => (c === 0 ? 24 : c === 1 ? 12 : 10);
  widths.forEach((w, c) => {
    ws.getColumn(c + 1).width = Math.max(minWidth(c), Math.ceil(w) + 3);
  });
  ws.views = [{
    state: "frozen",
    xSplit: monthly ? GRID.firstMonthCol : 1,
    ySplit: GRID.monthNumberRow,
    showGridLines: false,
  }];
}

type Put = (row: number, col: number, spec: CellSpec | undefined, fmt: NumberFormat, f?: Partial<ExcelJS.Font>, fit?: boolean) => void;

function writeLine(ws: ExcelJS.Worksheet, row: LineRow, r: number, months: number, colCount: number, put: Put, widths: number[]) {
  const monthly = months > 0;
  const bold = row.emphasis === "major" || row.emphasis === "subtotal";
  const labelCell = ws.getCell(r, 1);
  labelCell.font = font({ bold, italic: row.italic });
  labelCell.alignment = { indent: row.indent ?? 0 };
  widths[0] = Math.max(widths[0], (row.label.length + 2 * (row.indent ?? 0)) * (bold ? 1.1 : 1));

  const cellFont = { bold, italic: row.italic };
  if (monthly) {
    put(r, GRID.basisCol, row.basis?.(r), row.fmt, cellFont);
    if (row.note) put(r, GRID.firstMonthCol, { text: row.note }, "text", {}, false);
    if (row.month) for (let m = 0; m < months; m++) put(r, GRID.firstMonthCol + m, row.month(m), row.fmt, cellFont);
  } else {
    row.columns?.forEach((c, i) => put(r, 1 + i, c(r), row.fmt, cellFont));
  }

  const border = row.emphasis === "major" ? MAJOR_TOTAL_BORDER : row.emphasis === "subtotal" ? SUBTOTAL_BORDER : null;
  if (border) for (let c = 1; c <= colCount; c++) ws.getCell(r, c).border = border;
}
