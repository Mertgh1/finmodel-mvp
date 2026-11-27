import { endOfYear, maxAbs, total } from "./annualSummary";
import type { CalculatedModel } from "./types";

/** Balance-check tolerance for the UI badge (currency units). */
export const BALANCE_TOLERANCE = 1e-4;

export interface ModelKpis {
  threeYearRevenue: number;
  threeYearEbitda: number;
  /** Cash at the end of the horizon (Year 3, 4 or 5). */
  finalEndingCash: number;
  years: number;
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
    finalEndingCash: endOfYear(cash).at(-1) ?? 0,
    years: endOfYear(cash).length,
    minCash,
    minCashMonth: cash.indexOf(minCash),
    maxBalanceDiff,
    isBalanced: maxBalanceDiff < BALANCE_TOLERANCE,
  };
}
