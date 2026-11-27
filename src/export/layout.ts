import { total } from "@/engine/annualSummary";
import { CellRegistry, FIRST_MONTH_COL, GRID, lastMonthCol, type SheetName } from "./cellRegistry";
import type { NumberFormat } from "./styles";

/**
 * Declarative sheet layouts. Builders describe rows; formulas are closures resolved at
 * write time, after every sheet's rows are registered, so sheets can reference each
 * other in any direction (e.g. Balance_Sheet ↔ Cash_Flow) without ordering issues.
 */

/** A formula with its cached result, a hardcoded input (blue), or plain text. */
export type CellSpec =
  | { formula: string; result: number | Date }
  | { input: number | Date | string }
  | { text: string };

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
  /** Months C…AL (monthly layout). Omitted on scalar rows. */
  month?: (m: number) => CellSpec;
  /** Columns B onward (annual layout). */
  columns?: ((row: number) => CellSpec)[];
  /** Grey note written to the right of column B on scalar rows. */
  note?: string;
}

export type Row =
  | LineRow
  | { kind: "section"; label: string }
  | { kind: "subheader"; label: string; note?: string }
  | { kind: "blank" };

export interface SheetPlan {
  name: SheetName;
  title: string;
  subtitle: string;
  layout: "monthly" | "annual";
  /** Monthly: [column B header]. Annual: headers for columns B onward. */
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

export const formula = (f: string, result: number | Date): CellSpec => ({ formula: f, result });
export const input = (value: number | Date | string): CellSpec => ({ input: value });
export const text = (value: string): CellSpec => ({ text: value });

/** Column-B total of a monthly row: =SUM(C{r}:<last month>{r}). */
export const rowTotal =
  (values: number[]) =>
  (row: number): CellSpec =>
    formula(`SUM(${FIRST_MONTH_COL}${row}:${lastMonthCol(values.length)}${row})`, total(values));

/** =SUM(a,b,…) over explicit references; "0" when there is nothing to add. */
export const sumOf = (refs: string[], result: number): CellSpec =>
  formula(refs.length ? `SUM(${refs.join(",")})` : "0", result);

export const line = (spec: Omit<LineRow, "kind">): LineRow => ({ kind: "line", ...spec });
export const section = (label: string): Row => ({ kind: "section", label });
export const subheader = (label: string, note?: string): Row => ({ kind: "subheader", label, note });
export const blank = (): Row => ({ kind: "blank" });

/** Round to cents for diagnostic rows (balance checks), mirroring Excel's ROUND(x, 2); never -0. */
export const roundCents = (values: number[]): number[] => values.map((v) => Math.round(v * 100) / 100 + 0);
