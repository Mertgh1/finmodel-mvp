import { endOfYear, maxAbs, total } from "./annualSummary";
import type { CalculatedModel } from "./types";

/** Balance-check tolerance for the UI badge (currency units). */
export const BALANCE_TOLERANCE = 1e-4;

export interface ModelKpis {
  threeYearRevenue: number;
  threeYearEbitda: number;
  year3EndingCash: number;
  minCash: number;
  minCashMonth: number;
  maxBalanceDiff: number;
  isBalanced: boolean;
}

export function computeKpis(calc: CalculatedModel): ModelKpis {
  const cash = calc.balanceSheet.cash;
  const minCash = Math.min(...cash);
  const maxBalanceDiff = maxAbs(calc.balanceSheet.balanceCheck);
  return {
    threeYearRevenue: total(calc.incomeStatement.totalRevenue),
    threeYearEbitda: total(calc.incomeStatement.ebitda),
    year3EndingCash: endOfYear(cash)[2],
    minCash,
    minCashMonth: cash.indexOf(minCash),
    maxBalanceDiff,
    isBalanced: maxBalanceDiff < BALANCE_TOLERANCE,
  };
}
