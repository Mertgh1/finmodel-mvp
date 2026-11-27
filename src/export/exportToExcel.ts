import ExcelJS from "exceljs";
import type { CalculatedModel } from "@/engine/types";
import type { ModelState } from "@/types/model";
import { CellRegistry, GRID, monthCol, SHEET_ORDER, SHEETS, type SheetName } from "./cellRegistry";
import { XLSX_MIME } from "./constants";
import { createContext, monthDates } from "./context";
import { formula, registerPlan, type SheetPlan } from "./layout";
import { writeSheet } from "./sheetWriter";
import { assumptionsSheet, CONFIG_KEYS } from "./sheets/assumptionsSheet";
import { balanceSheetSheet } from "./sheets/balanceSheetSheet";
import { cashFlowSheet } from "./sheets/cashFlowSheet";
import { incomeStatementSheet } from "./sheets/incomeStatementSheet";
import { schedulesSheet } from "./sheets/schedulesSheet";
import { summarySheet } from "./sheets/summarySheet";
import { COLORS } from "./styles";

export { EXPORT_FILENAME, XLSX_MIME } from "./constants";

export interface ExportOptions {
  /**
   * Store the engine's value as each formula's cached result (default true), so previewers
   * that don't recalculate still show numbers. Excel recalculates on open regardless.
   */
  cacheResults?: boolean;
}

/** Config cells that formulas cite by fixed address (Assumptions!$B$5 = tax rate, etc.). */
const FIXED_CONFIG_ROWS: Record<string, number> = {
  [CONFIG_KEYS.taxRate]: 5,
  [CONFIG_KEYS.dso]: 6,
  [CONFIG_KEYS.dpo]: 7,
  [CONFIG_KEYS.initialCash]: 8,
  [CONFIG_KEYS.startDate]: 9,
};

const TAB_COLORS: Partial<Record<SheetName, string>> = {
  [SHEETS.summary]: COLORS.navy,
  [SHEETS.assumptions]: COLORS.input,
};

/**
 * Compiles the model into a workbook where every calculated cell is a live Excel formula
 * (inputs on Assumptions are the only hardcoded numbers).
 */
export function buildWorkbook(state: ModelState, calculated: CalculatedModel, options: ExportOptions = {}): ExcelJS.Workbook {
  const reg = new CellRegistry();
  const ctx = createContext(state, calculated, reg);

  // Phase 1: lay out and register every sheet. Assumptions goes first because the
  // schedule builder resolves its references eagerly; all other references are lazy.
  const builders = [assumptionsSheet, schedulesSheet, incomeStatementSheet, balanceSheetSheet, cashFlowSheet, summarySheet];
  const plans = new Map<SheetName, SheetPlan>();
  for (const build of builders) {
    const plan = build(ctx);
    registerPlan(plan, reg);
    plans.set(plan.name, plan);
  }
  for (const [key, row] of Object.entries(FIXED_CONFIG_ROWS)) {
    if (reg.get(key).row !== row) throw new Error(`Assumptions layout drifted: ${key} must be on row ${row}`);
  }

  // Phase 2: write sheets in presentation order.
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "FinModel";
  workbook.created = new Date();
  workbook.calcProperties.fullCalcOnLoad = true;

  const months = calculated.months.length;
  const dates = monthDates(state.config.startDate, months);
  const dateRow = GRID.dateRow;
  const monthRow = GRID.monthNumberRow;

  for (const name of SHEET_ORDER) {
    const plan = plans.get(name)!;
    const ws = workbook.addWorksheet(name, { properties: { tabColor: TAB_COLORS[name] ? { argb: TAB_COLORS[name] } : undefined } });
    writeSheet(ws, plan, {
      months,
      cacheResults: options.cacheResults ?? true,
      currencyLabel: state.config.currency,
      dateHeader: (m) =>
        m === 0
          ? formula(reg.scalar(CONFIG_KEYS.startDate, name), dates[0])
          : formula(`EDATE(${monthCol(m - 1)}${dateRow},1)`, dates[m]),
      monthNumber: (m) => (m === 0 ? { input: 1 } : formula(`${monthCol(m - 1)}${monthRow}+1`, m + 1)),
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
