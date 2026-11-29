import { MAX_MONTHS } from "@/types/model";

/**
 * Coordinates for the exported workbook. Every monthly tab uses the same grid:
 *   Column A = line item label, Column B = notes / basis / total,
 *   Columns C onward = months 1…N (C…AL for 3 years, C…BJ for 5), headed with MMM-YY dates.
 * Rows 1–4 are headers (title, subtitle, dates, month #); data starts on row 5.
 */

export const SHEETS = {
  cover: "Cover",
  dashboard: "Dashboard",
  inputs: "Inputs",
  overrides: "Overrides",
  drivers: "Drivers",
  revenue: "Revenue_COGS",
  costs: "Costs_Payroll",
  assets: "Fixed_Assets",
  debt: "Debt_Schedule",
  income: "Income_Statement",
  balance: "Balance_Sheet",
  cashflow: "Cash_Flow",
  directCash: "Cash_Flow_Direct",
  units: "Unit_PnL",
  annual: "Annual_Statements",
} as const;
export type SheetName = (typeof SHEETS)[keyof typeof SHEETS];

/** Workbook tab order: inputs → calculations → statements → summaries. */
export const SHEET_ORDER: SheetName[] = [
  SHEETS.cover, SHEETS.dashboard, SHEETS.annual, SHEETS.income, SHEETS.balance, SHEETS.cashflow, SHEETS.directCash,
  SHEETS.units, SHEETS.revenue, SHEETS.costs, SHEETS.assets, SHEETS.debt, SHEETS.drivers, SHEETS.inputs, SHEETS.overrides,
];

/** One-line description of each tab for the cover's contents list. */
export const SHEET_PURPOSE: Record<SheetName, string> = {
  [SHEETS.cover]: "This page",
  [SHEETS.dashboard]: "Executive & investor KPIs by year",
  [SHEETS.annual]: "Annual income statement, balance sheet and cash flow",
  [SHEETS.income]: "Monthly income statement",
  [SHEETS.balance]: "Monthly balance sheet with balance check",
  [SHEETS.cashflow]: "Monthly cash flow (indirect) with minimum-cash test",
  [SHEETS.directCash]: "Monthly cash in / cash out by category (direct method)",
  [SHEETS.units]: "P&L by business unit with central-cost allocation",
  [SHEETS.revenue]: "Revenue drivers, units and their direct costs",
  [SHEETS.costs]: "Payroll by role and general costs by cost center",
  [SHEETS.assets]: "Asset register depreciation (straight-line / declining balance)",
  [SHEETS.debt]: "Loans: draws, repayments and interest on opening balances",
  [SHEETS.drivers]: "Every growth rule evaluated month by month",
  [SHEETS.inputs]: "All assumptions — change the blue cells",
  [SHEETS.overrides]: "Type a value in any month to override a rule",
};

export const GRID = {
  labelCol: 0,
  basisCol: 1,
  firstMonthCol: 2,
  titleRow: 1,
  subtitleRow: 2,
  dateRow: 3,
  monthNumberRow: 4,
  firstDataRow: 5,
} as const;

/** 0-based column index → Excel letters: 0 → A, 25 → Z, 26 → AA, 37 → AL. */
export function colLetter(index: number): string {
  if (!Number.isInteger(index) || index < 0) throw new RangeError(`Invalid column index: ${index}`);
  let n = index + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

/** Column letter for model month m (0-based): 0 → C, 35 → AL, 59 → BJ. */
export function monthCol(m: number): string {
  if (!Number.isInteger(m) || m < 0 || m >= MAX_MONTHS) throw new RangeError(`Invalid month: ${m}`);
  return colLetter(GRID.firstMonthCol + m);
}

export const FIRST_MONTH_COL = monthCol(0);
/** Last month column for a horizon of `months` (36 → AL, 60 → BJ). */
export const lastMonthCol = (months: number) => monthCol(months - 1);
export const BASIS_COL = colLetter(GRID.basisCol);

/** Sheet prefix for a cross-sheet reference; quotes names containing characters like "&". */
export function sheetPrefix(name: string): string {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? `${name}!` : `'${name.replace(/'/g, "''")}'!`;
}

export interface RowAddress {
  sheet: SheetName;
  row: number;
}

/** Records the sheet + row of every line item so formulas can reference each other by key. */
export class CellRegistry {
  private readonly rows = new Map<string, RowAddress>();

  register(key: string, sheet: SheetName, row: number): void {
    if (this.rows.has(key)) throw new Error(`Duplicate registry key: ${key}`);
    this.rows.set(key, { sheet, row });
  }

  has(key: string): boolean {
    return this.rows.has(key);
  }

  get(key: string): RowAddress {
    const addr = this.rows.get(key);
    if (!addr) throw new Error(`Unknown registry key: ${key}`);
    return addr;
  }

  /** A1 reference to any column of a row; sheet-qualified when `from` is another sheet. */
  cell(key: string, col: string, from: SheetName, absolute = false): string {
    const { sheet, row } = this.get(key);
    const a1 = absolute ? "$" + col + "$" + row : col + row;
    return sheet === from ? a1 : sheetPrefix(sheet) + a1;
  }

  /** Reference to month m (0-based) of a row. */
  month(key: string, m: number, from: SheetName): string {
    return this.cell(key, monthCol(m), from);
  }

  /** Range over months m0…m1 of a row, e.g. Income_Statement!C7:N7. */
  monthRange(key: string, m0: number, m1: number, from: SheetName): string {
    const { sheet, row } = this.get(key);
    const range = `${monthCol(m0)}${row}:${monthCol(m1)}${row}`;
    return sheet === from ? range : sheetPrefix(sheet) + range;
  }

  /** Absolute reference to a scalar stored in column B, e.g. Assumptions!$B$5. */
  scalar(key: string, from: SheetName): string {
    return this.cell(key, BASIS_COL, from, true);
  }

  entries(): [string, RowAddress][] {
    return [...this.rows.entries()];
  }
}
