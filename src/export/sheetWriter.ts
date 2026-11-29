import type ExcelJS from "exceljs";
import { colLetter, GRID } from "./cellRegistry";
import type { CellSpec, LineRow, SheetPlan } from "./layout";
import {
  COLORS, displayLength, font, formulaColor, INPUT_BORDER, MAJOR_TOTAL_BORDER, NUM_FMT, type NumberFormat,
  solidFill, SUBTOTAL_BORDER,
} from "./styles";

export interface WriteOptions {
  /** Horizon in months (36, 48 or 60). */
  months: number;
  /** Store each formula's engine-computed result so viewers that don't recalc show values. */
  cacheResults: boolean;
  /** Row-3 date header and row-4 month-number cells for monthly sheets. */
  dateHeader: (m: number) => CellSpec;
  monthNumber: (m: number) => CellSpec;
  currencyLabel: string;
}

type Put = (row: number, col: number, spec: CellSpec | undefined, fmt: NumberFormat, f?: Partial<ExcelJS.Font>, fit?: boolean) => void;

function columnCount(plan: SheetPlan, months: number): number {
  if (plan.layout === "monthly") return GRID.firstMonthCol + months;
  let n = 1 + plan.headers.length;
  for (const r of plan.rows) {
    if (r.kind === "columns") n = Math.max(n, 1 + r.labels.length);
    if (r.kind === "line" && r.columns) n = Math.max(n, 1 + r.columns.length);
  }
  return n;
}

/** Renders a SheetPlan with consistent styling, freeze panes and auto-fit column widths. */
export function writeSheet(ws: ExcelJS.Worksheet, plan: SheetPlan, opts: WriteOptions): void {
  const monthly = plan.layout === "monthly";
  const colCount = columnCount(plan, opts.months);
  const widths = new Array<number>(colCount).fill(0);

  const put: Put = (row, col, spec, rowFmt, f = {}, fit = true) => {
    if (!spec) return;
    const cell = ws.getCell(row, col + 1);
    const fmt = spec.fmt ?? rowFmt;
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
      cell.fill = solidFill(COLORS.inputFill);
      cell.border = INPUT_BORDER;
      if (spec.options) {
        cell.dataValidation = { type: "list", allowBlank: true, formulae: [`"${spec.options.join(",")}"`] };
      }
    } else {
      cell.value = spec.text;
      color = COLORS.muted;
      shown = spec.text;
    }
    if (!("text" in spec)) cell.numFmt = NUM_FMT[fmt];
    // Explicit colours (e.g. white header text) win over the input/formula/link convention.
    cell.font = font({ ...f, color: f.color ?? { argb: color } });
    const leftText = ("text" in spec || typeof shown === "string") && !(plan.layout === "annual" && col > 0);
    cell.alignment = { horizontal: leftText ? "left" : "right" };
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
  band(GRID.titleRow, COLORS.navy, { bold: true, size: 14, color: { argb: COLORS.white } });
  ws.getCell(GRID.titleRow, 1).value = plan.title;
  ws.getRow(GRID.titleRow).height = 26;
  ws.getCell(GRID.titleRow, 1).alignment = { vertical: "middle" };
  ws.getCell(GRID.subtitleRow, 1).value = plan.subtitle;
  ws.getCell(GRID.subtitleRow, 1).font = font({ italic: true, size: 9, color: { argb: COLORS.muted } });

  // Row 3: column headers. Row 4: month numbers / period-end dates.
  const headerFont = { bold: true, color: { argb: COLORS.white } };
  const subFont = { size: 9, color: { argb: COLORS.muted } };
  band(GRID.dateRow, COLORS.accent, headerFont);
  band(GRID.monthNumberRow, COLORS.monthNumberFill, subFont);
  ws.getCell(GRID.dateRow, 1).value = `(${opts.currencyLabel})`;
  if (monthly) {
    ws.getCell(GRID.monthNumberRow, 1).value = "Month #";
    ws.getCell(GRID.dateRow, 2).value = plan.headers[0];
    for (let m = 0; m < opts.months; m++) {
      put(GRID.dateRow, GRID.firstMonthCol + m, opts.dateHeader(m), "date", headerFont);
      put(GRID.monthNumberRow, GRID.firstMonthCol + m, opts.monthNumber(m), "integer", subFont);
    }
  } else {
    if (plan.layout === "annual") ws.getCell(GRID.monthNumberRow, 1).value = "Period ending";
    plan.headers.forEach((h, i) => {
      put(GRID.dateRow, 1 + i, { text: h }, "text", headerFont);
      put(GRID.monthNumberRow, 1 + i, plan.subHeader?.[i], "date", subFont);
    });
  }
  for (const r of [GRID.dateRow, GRID.monthNumberRow]) for (let c = 2; c <= colCount; c++) ws.getCell(r, c).alignment = { horizontal: "right" };

  // Data rows
  plan.rows.forEach((row, i) => {
    const r = GRID.firstDataRow + i;
    if (row.kind === "blank") return;
    if (row.kind === "section") {
      band(r, COLORS.sectionFill, { bold: true, size: 11, color: { argb: COLORS.navy } });
      ws.getCell(r, 1).value = row.label;
      ws.getRow(r).height = 18;
      return;
    }
    if (row.kind === "columns") {
      band(r, COLORS.columnsFill, { bold: true, size: 9, color: { argb: COLORS.muted } });
      row.labels.forEach((l, c) => {
        const cell = ws.getCell(r, c + 2);
        cell.value = l;
        cell.alignment = { horizontal: "right", wrapText: true };
        widths[c + 1] = Math.max(widths[c + 1], Math.min(14, l.length));
      });
      return;
    }
    const labelCell = ws.getCell(r, 1);
    labelCell.value = row.label;
    if (row.kind === "subheader") {
      labelCell.font = font({ bold: true, color: { argb: COLORS.navy } });
      put(r, 1, row.note ? { text: row.note } : undefined, "text", { italic: true }, false);
      widths[0] = Math.max(widths[0], row.label.length * 1.1);
      return;
    }
    writeLine(ws, row, r, monthly ? opts.months : 0, colCount, put, widths);
  });

  // Auto-fit with padding so numbers never render as ###
  const minWidth = (c: number) => (c === 0 ? 26 : c === 1 ? 12 : 10);
  widths.forEach((w, c) => {
    ws.getColumn(c + 1).width = Math.min(c === 0 ? 70 : 40, Math.max(minWidth(c), Math.ceil(w) + 3));
  });
  ws.views = [{
    state: "frozen",
    xSplit: monthly ? GRID.firstMonthCol : 1,
    ySplit: GRID.monthNumberRow,
    showGridLines: false,
  }];
  ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:4" };
}

function writeLine(ws: ExcelJS.Worksheet, row: LineRow, r: number, months: number, colCount: number, put: Put, widths: number[]) {
  const monthly = months > 0;
  const bold = row.emphasis === "major" || row.emphasis === "subtotal";
  const labelCell = ws.getCell(r, 1);
  labelCell.font = font({ bold, italic: row.italic, color: { argb: row.italic ? COLORS.muted : COLORS.formula } });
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
  if (row.emphasis === "major") for (let c = 1; c <= colCount; c++) ws.getCell(r, c).fill = solidFill(COLORS.monthNumberFill);

  const first = monthly ? GRID.firstMonthCol : 1;
  const ref = `${colLetter(first)}${r}:${colLetter(colCount - 1)}${r}`;
  const style = (fill: string, color: string) => ({ fill: solidFill(fill), font: { color: { argb: color }, bold: true } });
  if (row.check) {
    ws.addConditionalFormatting({ ref, rules: [
      { type: "cellIs", operator: "equal", formulae: ["0"], priority: 1, style: style(COLORS.goodFill, COLORS.good) },
      { type: "cellIs", operator: "lessThan", formulae: ["0"], priority: 2, style: style(COLORS.badFill, COLORS.bad) },
      { type: "cellIs", operator: "greaterThan", formulae: ["0"], priority: 3, style: style(COLORS.badFill, COLORS.bad) },
    ] });
  }
  if (row.warnNegative) {
    ws.addConditionalFormatting({ ref, rules: [
      { type: "cellIs", operator: "lessThan", formulae: ["0"], priority: 1, style: style(COLORS.badFill, COLORS.bad) },
    ] });
  }
}
