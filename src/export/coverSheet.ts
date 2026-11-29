import type ExcelJS from "exceljs";
import { SHEET_ORDER, SHEET_PURPOSE, sheetPrefix, SHEETS } from "./cellRegistry";
import type { ExportContext } from "./context";
import { balanceKey } from "./sheets/balanceSheetSheet";
import { directKey } from "./sheets/directCashSheet";
import { CONFIG_KEYS, configRef } from "./sheets/inputsSheet";
import { unitKey } from "./sheets/unitPnlSheet";
import { COLORS, font, INPUT_BORDER, solidFill } from "./styles";

/** Sum of |check| over every month of a check row, from the cover. */
const checkTotal = (ctx: ExportContext, key: string) =>
  `SUMPRODUCT(ABS(${ctx.reg.monthRange(key, 0, ctx.months - 1, SHEETS.cover)}))`;

/** Cover page: what the model is, its integrity checks, the colour legend and a linked contents list. */
export function writeCover(ws: ExcelJS.Worksheet, ctx: ExportContext, opts: { cacheResults: boolean; scenarioLabel: string }) {
  const { state } = ctx;
  ws.getColumn(1).width = 3;
  ws.getColumn(2).width = 34;
  ws.getColumn(3).width = 58;
  ws.getColumn(4).width = 14;
  for (let c = 1; c <= 4; c++) {
    ws.getCell(1, c).fill = solidFill(COLORS.navy);
    ws.getCell(2, c).fill = solidFill(COLORS.navy);
  }
  ws.getRow(1).height = 40;
  ws.getRow(2).height = 22;
  const title = ws.getCell("B1");
  title.value = state.business.name || "Financial model";
  title.font = font({ bold: true, size: 22, color: { argb: COLORS.white } });
  title.alignment = { vertical: "bottom" };
  const sub = ws.getCell("B2");
  sub.value = `${state.config.horizonYears}-year integrated financial model · ${opts.scenarioLabel}`;
  sub.font = font({ size: 11, color: { argb: "FFC9D3E3" } });

  let r = 4;
  const heading = (label: string) => {
    r += 1;
    const cell = ws.getCell(r, 2);
    cell.value = label.toUpperCase();
    cell.font = font({ bold: true, size: 10, color: { argb: COLORS.accent } });
    cell.border = { bottom: { style: "thin", color: { argb: COLORS.rule } } };
    ws.getCell(r, 3).border = cell.border;
    r += 1;
  };
  const row = (label: string, value: ExcelJS.CellValue, numFmt?: string, valueFont: Partial<ExcelJS.Font> = {}) => {
    ws.getCell(r, 2).value = label;
    ws.getCell(r, 2).font = font({ color: { argb: COLORS.muted } });
    const cell = ws.getCell(r, 3);
    cell.value = value;
    if (numFmt) cell.numFmt = numFmt;
    cell.font = font(valueFont);
    cell.alignment = { horizontal: "left" };
    r += 1;
    return cell;
  };
  const f = (formula: string, result: string | Date): ExcelJS.CellValue =>
    (opts.cacheResults ? { formula, result } : { formula }) as ExcelJS.CellValue;

  if (state.business.description) {
    ws.getCell("B4").value = state.business.description;
    ws.getCell("B4").font = font({ italic: true, color: { argb: COLORS.muted } });
    ws.mergeCells("B4:C4");
  }
  heading("Model");
  row("First month", f(configRef(ctx, CONFIG_KEYS.startDate, SHEETS.cover), new Date(Date.UTC(
    Number(state.config.startDate.slice(0, 4)), Number(state.config.startDate.slice(5)) - 1, 1))), "mmmm yyyy", { color: { argb: COLORS.link } });
  row("Horizon", `${ctx.months} months (${state.config.horizonYears} years)`);
  row("Currency", state.config.currency);
  row("Business units", ctx.units.map((u) => u.name).join(" · "));
  row("Exported", new Date().toISOString().slice(0, 10));

  heading("Integrity checks");
  const status = (label: string, key: string) => {
    const ok = f(`IF(${checkTotal(ctx, key)}<0.01,"✔ OK","✖ Check")`, "✔ OK");
    const cell = row(label, ok, undefined, { bold: true, color: { argb: COLORS.link } });
    ws.addConditionalFormatting({ ref: cell.address, rules: [
      { type: "containsText", operator: "containsText", text: "OK", priority: 1,
        style: { font: { color: { argb: COLORS.good }, bold: true }, fill: solidFill(COLORS.goodFill) } },
      { type: "containsText", operator: "containsText", text: "Check", priority: 2,
        style: { font: { color: { argb: COLORS.bad }, bold: true }, fill: solidFill(COLORS.badFill) } },
    ] });
  };
  status("Balance sheet balances every month", balanceKey.balanceCheck);
  status("Direct cash flow = indirect cash flow", directKey.check);
  status("Business units add up to EBITDA", unitKey.check);

  heading("Colour code");
  const legend = (label: string, sample: string, color: string, fill?: string) => {
    const cell = row(label, sample, undefined, { color: { argb: color } });
    if (fill) { cell.fill = solidFill(fill); cell.border = INPUT_BORDER; }
  };
  legend("Input — change me", "1,000", COLORS.input, COLORS.inputFill);
  legend("Formula on the same sheet", "1,000", COLORS.formula);
  legend("Link from another sheet", "1,000", COLORS.link);

  heading("How to use");
  for (const tip of [
    "Change assumptions on Inputs (growth rules, payroll, assets, loans, settings).",
    "Type one-off values for single months on Overrides; clear a cell to return to the rule.",
    "Everything else is a live formula: statements, cash flow and the dashboard update instantly.",
  ]) row("•", tip);

  heading("Contents");
  for (const name of SHEET_ORDER.filter((n) => n !== SHEETS.cover)) {
    const link = ws.getCell(r, 2);
    link.value = { text: name.replace(/_/g, " "), hyperlink: `#${sheetPrefix(name)}A1` };
    link.font = font({ color: { argb: COLORS.accent }, underline: true });
    ws.getCell(r, 3).value = SHEET_PURPOSE[name];
    ws.getCell(r, 3).font = font({ color: { argb: COLORS.muted } });
    r += 1;
  }
  ws.views = [{ showGridLines: false }];
  ws.pageSetup = { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 1 };
}
