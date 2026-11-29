import type { CalculatedModel } from "../types";
import { balanceSheetRows } from "./balanceSheetView";
import { cashFlowRows } from "./cashFlowView";
import { directCashRows } from "./directCashView";
import { incomeStatementRows } from "./incomeStatementView";
import { scheduleRows } from "./schedulesView";
import { unitRows } from "./unitsView";
import { buildColumns, rowBuilder, type Period, type StatementId, type StatementTable } from "./table";

export * from "./table";

export const STATEMENTS: { id: StatementId; title: string }[] = [
  { id: "income", title: "Income Statement" },
  { id: "balance", title: "Balance Sheet" },
  { id: "cashflow", title: "Cash Flow" },
  { id: "cashdirect", title: "Cash In / Out" },
  { id: "units", title: "Business Units" },
  { id: "schedules", title: "Assets & Debt" },
];

const ROWS = {
  income: incomeStatementRows,
  balance: balanceSheetRows,
  cashflow: cashFlowRows,
  cashdirect: directCashRows,
  units: unitRows,
  schedules: scheduleRows,
} as const;

/** Display-ready table for one statement. All aggregation happens here, not in the UI. */
export function buildStatementTable(calc: CalculatedModel, id: StatementId, period: Period): StatementTable {
  const title = STATEMENTS.find((s) => s.id === id)!.title;
  return { id, title, columns: buildColumns(calc, period), rows: ROWS[id](calc, rowBuilder(period)) };
}

/** Every line item across all statements at monthly granularity (used for diffing). */
export function allStatementRows(calc: CalculatedModel) {
  return STATEMENTS.flatMap((s) => buildStatementTable(calc, s.id, "monthly").rows);
}
