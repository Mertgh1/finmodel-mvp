import ExcelJS from "exceljs";
import type { CalculatedModel } from "@/engine/types";
import type { ModelState } from "@/types/model";
import { CellRegistry, monthCol, GRID, SHEET_ORDER, SHEETS, type SheetName } from "./cellRegistry";
import { XLSX_MIME } from "./constants";
import { createContext, monthDates } from "./context";
import { writeCover } from "./coverSheet";
import { formula, registerPlan, type SheetPlan } from "./layout";
import { writeSheet } from "./sheetWriter";
import { annualSheet } from "./sheets/annualSheet";
import { assetsSheet } from "./sheets/assetsSheet";
import { balanceSheetSheet } from "./sheets/balanceSheetSheet";
import { cashFlowSheet } from "./sheets/cashFlowSheet";
import { costsSheet } from "./sheets/costsSheet";
import { dashboardSheet } from "./sheets/dashboardSheet";
import { debtSheet } from "./sheets/debtSheet";
import { directCashSheet } from "./sheets/directCashSheet";
import { driversSheet, overridesSheet } from "./sheets/driversSheet";
import { incomeStatementSheet } from "./sheets/incomeStatementSheet";
import { CONFIG_KEYS, configRef, inputsSheet } from "./sheets/inputsSheet";
import { revenueSheet } from "./sheets/revenueSheet";
import { unitPnlSheet } from "./sheets/unitPnlSheet";
import { COLORS } from "./styles";

export { EXPORT_FILENAME, XLSX_MIME } from "./constants";

export interface ExportOptions {
  /**
   * Store the engine's value as each formula's cached result (default true), so previewers
   * that don't recalculate still show numbers. Excel recalculates on open regardless.
   */
  cacheResults?: boolean;
  /** Shown on the cover, e.g. "Base case" or "Worst case". */
  scenarioLabel?: string;
}

const TAB_COLORS: Partial<Record<SheetName, string>> = {
  [SHEETS.cover]: COLORS.navy,
  [SHEETS.dashboard]: COLORS.navy,
  [SHEETS.annual]: COLORS.accent,
  [SHEETS.income]: COLORS.accent,
  [SHEETS.balance]: COLORS.accent,
  [SHEETS.cashflow]: COLORS.accent,
  [SHEETS.directCash]: COLORS.accent,
  [SHEETS.inputs]: "FFF2C200",
  [SHEETS.overrides]: "FFF2C200",
};

const BUILDERS = [
  inputsSheet, overridesSheet, driversSheet, revenueSheet, costsSheet, assetsSheet, debtSheet,
  incomeStatementSheet, balanceSheetSheet, cashFlowSheet, directCashSheet, unitPnlSheet, annualSheet, dashboardSheet,
];

/**
 * Compiles the model into a workbook where every calculated cell is a live Excel formula.
 * The only hardcoded numbers are the inputs on Inputs and Overrides.
 */
export function buildWorkbook(state: ModelState, calculated: CalculatedModel, options: ExportOptions = {}): ExcelJS.Workbook {
  const reg = new CellRegistry();
  const ctx = createContext(state, calculated, reg);
  const cacheResults = options.cacheResults ?? true;

  // Phase 1: lay out and register every sheet (references are resolved lazily at write time).
  const plans = new Map<SheetName, SheetPlan>();
  for (const build of BUILDERS) {
    const plan = build(ctx);
    registerPlan(plan, reg);
    plans.set(plan.name, plan);
  }

  // Phase 2: write sheets in presentation order.
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "QimahLabs";
  workbook.title = `${state.business.name || "Financial model"} — financial model`;
  workbook.created = new Date();
  workbook.calcProperties.fullCalcOnLoad = true;

  const months = calculated.months.length;
  const dates = monthDates(state.config.startDate, months);
  for (const name of SHEET_ORDER) {
    const tabColor = TAB_COLORS[name] ? { argb: TAB_COLORS[name] } : undefined;
    const ws = workbook.addWorksheet(name, { properties: { tabColor } });
    if (name === SHEETS.cover) {
      writeCover(ws, ctx, { cacheResults, scenarioLabel: options.scenarioLabel ?? "Base case" });
      continue;
    }
    writeSheet(ws, plans.get(name)!, {
      months,
      cacheResults,
      currencyLabel: state.config.currency,
      dateHeader: (m) =>
        m === 0
          ? formula(configRef(ctx, CONFIG_KEYS.startDate, name), dates[0])
          : formula(`EDATE(${monthCol(m - 1)}${GRID.dateRow},1)`, dates[m]),
      monthNumber: (m) => (m === 0 ? formula("1", 1) : formula(`${monthCol(m - 1)}${GRID.monthNumberRow}+1`, m + 1)),
    });
  }
  return workbook;
}

export async function exportModelToExcel(
  state: ModelState,
  calculated: CalculatedModel,
  options: ExportOptions = {},
): Promise<Blob> {
  const buffer = await buildWorkbook(state, calculated, options).xlsx.writeBuffer();
  return new Blob([buffer as ArrayBuffer], { type: XLSX_MIME });
}
