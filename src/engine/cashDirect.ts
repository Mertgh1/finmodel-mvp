import type { CashLine, MonthlySeries } from "@/types/model";
import { add, sub, zeros } from "./series";
import type { CalculatedModel } from "./types";

/**
 * Direct-method cash flow: where cash actually came from and went, by category. Reconciles
 * exactly to the indirect cash flow statement (same net change every month).
 */

export interface CashLineMeta {
  id: CashLine;
  label: string;
  /** +1 = money in, −1 = money out. */
  sign: 1 | -1;
  group: "operating" | "investing" | "financing";
}

export const CASH_LINES: CashLineMeta[] = [
  { id: "receipts", label: "Receipts from customers", sign: 1, group: "operating" },
  { id: "otherInflows", label: "Other cash in", sign: 1, group: "operating" },
  { id: "directCosts", label: "Payments to suppliers (direct costs)", sign: -1, group: "operating" },
  { id: "payroll", label: "Payroll", sign: -1, group: "operating" },
  { id: "operatingExpenses", label: "Operating expenses", sign: -1, group: "operating" },
  { id: "interest", label: "Interest", sign: -1, group: "operating" },
  { id: "tax", label: "Tax", sign: -1, group: "operating" },
  { id: "capex", label: "Asset purchases (CapEx)", sign: -1, group: "investing" },
  { id: "loanDrawdowns", label: "Loans received", sign: 1, group: "financing" },
  { id: "loanRepayments", label: "Loan repayments", sign: -1, group: "financing" },
];

/** Planned amounts per line (all positive), plus totals. */
export interface DirectCashFlow {
  lines: Record<CashLine, MonthlySeries>;
  cashIn: MonthlySeries;
  cashOut: MonthlySeries;
  net: MonthlySeries;
  opening: MonthlySeries;
  closing: MonthlySeries;
}

/** Net flow of a set of line values: Σ sign × amount. */
export const netOf = (values: Partial<Record<CashLine, number>>) =>
  CASH_LINES.reduce((acc, l) => acc + l.sign * (values[l.id] ?? 0), 0);

export function buildDirectCashFlow(calc: CalculatedModel): DirectCashFlow {
  const { incomeStatement: is, cashFlow: cf, schedules: s } = calc;
  const months = calc.months.length;
  // receipts = revenue − ΔAR ; supplier payments = purchases − ΔAP
  const receipts = add(is.totalRevenue, cf.changeInAccountsReceivable);
  const directCosts = sub(s.costs.purchases, cf.changeInAccountsPayable);
  const operatingExpenses = sub(sub(add(is.cogs, is.totalOpex), s.costs.purchases), s.payroll.total);
  const lines: Record<CashLine, MonthlySeries> = {
    receipts,
    otherInflows: zeros(months),
    directCosts,
    payroll: [...s.payroll.total],
    operatingExpenses,
    interest: [...is.interestExpense],
    tax: [...is.taxes],
    capex: [...s.capex.additions],
    loanDrawdowns: [...s.debt.drawdowns],
    loanRepayments: [...s.debt.repayments],
  };
  const sum = (sign: 1 | -1) => CASH_LINES.filter((l) => l.sign === sign)
    .reduce((acc, l) => add(acc, lines[l.id]), zeros(months));
  const cashIn = sum(1);
  const cashOut = sum(-1);
  return { lines, cashIn, cashOut, net: sub(cashIn, cashOut), opening: [...cf.beginningCash], closing: [...cf.endingCash] };
}
