import { total } from "@/engine/annualSummary";
import { CellRegistry, FIRST_MONTH_COL, GRID, lastMonthCol, type SheetName } from "./cellRegistry";
import type { NumberFormat } from "./styles";

/**
 * Declarative sheet layouts. Builders describe rows; formulas are closures resolved at
 * write time, after every sheet's rows are registered, so sheets can reference each
 * other in any direction (e.g. Balance_Sheet ↔ Cash_Flow) without ordering issues.
 */

export type Result = number | Date | string;

/** Per-cell extras: a number format that overrides the row's, and a dropdown list. */
interface CellExtras {
  fmt?: NumberFormat;
  options?: string[];
}

/** A formula with its cached result, an input (blue; null = empty input cell), or plain text. */
export type CellSpec = (
  | { formula: string; result: Result }
  | { input: number | Date | string | null }
  | { text: string }
) & CellExtras;

export type Emphasis = "normal" | "subtotal" | "major";

export interface LineRow {
  kind: "line";
  key?: string;
  label: string;
  fmt: NumberFormat;
  indent?: 0 | 1 | 2;
  emphasis?: Emphasis;
  italic?: boolean;
  /** Column B (basis / total / scalar input). Receives this row's number for self-references. */
  basis?: (row: number) => CellSpec | undefined;
  /** Month columns (monthly layout). Omitted on scalar rows. */
  month?: (m: number) => CellSpec;
  /** Columns B onward (annual / table layout). */
  columns?: ((row: number) => CellSpec | undefined)[];
  /** Grey note written to the right of column B on scalar rows. */
  note?: string;
  /** Green when the row's values are all ~0, red otherwise (balance checks). */
  check?: boolean;
  /** Negative values turn red (e.g. cash below the buffer). */
  warnNegative?: boolean;
}

export type Row =
  | LineRow
  | { kind: "section"; label: string }
  | { kind: "subheader"; label: string; note?: string }
  /** Column headings for the table below it (table layout). */
  | { kind: "columns"; labels: string[] }
  | { kind: "blank" };

export interface SheetPlan {
  name: SheetName;
  title: string;
  subtitle: string;
  /** monthly: months across · annual: years across · table: free columns with their own headings. */
  layout: "monthly" | "annual" | "table";
  /** Monthly: [column B header]. Annual/table: headers for columns B onward. */
  headers: string[];
  /** Annual layout: row-4 cells (e.g. period-end dates) for columns B onward. */
  subHeader?: CellSpec[];
  rows: Row[];
}

/** Assign row numbers (data starts on row 5) and register every keyed line. */
export function registerPlan(plan: SheetPlan, reg: CellRegistry): void {
  plan.rows.forEach((row, i) => {
    if (row.kind === "line" && row.key) reg.register(row.key, plan.name, GRID.firstDataRow + i);
  });
}

// ---- Cell helpers used by the sheet builders ----

export const formula = (f: string, result: Result, extras: CellExtras = {}): CellSpec => ({ formula: f, result, ...extras });
export const input = (value: number | Date | string | null, extras: CellExtras = {}): CellSpec => ({ input: value, ...extras });
export const text = (value: string): CellSpec => ({ text: value });

/** Column-B total of a monthly row: =SUM(C{r}:<last month>{r}). */
export const rowTotal =
  (values: number[]) =>
  (row: number): CellSpec =>
    formula(`SUM(${FIRST_MONTH_COL}${row}:${lastMonthCol(values.length)}${row})`, total(values));

/** =SUM(a,b,…) over explicit references; "0" when there is nothing to add. */
export const sumOf = (refs: string[], result: number): CellSpec =>
  formula(refs.length ? `SUM(${refs.join(",")})` : "0", result);

/** "SUM(a,b)" / "a" / "0" as an expression to embed in a larger formula. */
export const sumExpr = (refs: string[]): string =>
  refs.length === 0 ? "0" : refs.length === 1 ? refs[0] : `SUM(${refs.join(",")})`;

export const line = (spec: Omit<LineRow, "kind">): LineRow => ({ kind: "line", ...spec });
export const section = (label: string): Row => ({ kind: "section", label });
export const subheader = (label: string, note?: string): Row => ({ kind: "subheader", label, note });
export const columnsRow = (labels: string[]): Row => ({ kind: "columns", labels });
export const blank = (): Row => ({ kind: "blank" });

/** Round to cents for diagnostic rows (balance checks), mirroring Excel's ROUND(x, 2); never -0. */
export const roundCents = (values: number[]): number[] => values.map((v) => Math.round(v * 100) / 100 + 0);
