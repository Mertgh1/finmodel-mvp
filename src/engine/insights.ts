import { endOfYear, sumByYear, total } from "./annualSummary";
import type { CalculatedModel } from "./types";

/** Headline results of a calculated model (used by scenarios, analysis and the review). */
export interface ModelInsights {
  years: number;
  revenueByYear: number[];
  ebitdaByYear: number[];
  netIncomeByYear: number[];
  endingCashByYear: number[];
  totalRevenue: number;
  totalEbitda: number;
  totalNetIncome: number;
  endingCash: number;
  minCash: number;
  minCashMonth: number;
  /** First month cash goes below zero; null if it never does. */
  cashNegativeMonth: number | null;
  /** Cash that must be raised to never go negative (0 if none). */
  fundingNeed: number;
  /** First month with positive EBITDA; null if never. */
  firstProfitMonth: number | null;
  /** First month from which EBITDA stays positive to the end; null if never. */
  sustainedProfitMonth: number | null;
  /** Gross and EBITDA margin over the final model year (decimals; 0 when no revenue). */
  finalGrossMargin: number;
  finalEbitdaMargin: number;
  /** Final-year revenue ÷ first-year revenue (0 when Year 1 has no revenue). */
  revenueGrowthMultiple: number;
}

export function computeInsights(calc: CalculatedModel): ModelInsights {
  const is = calc.incomeStatement;
  const cash = calc.balanceSheet.cash;
  const minCash = Math.min(...cash);
  const negative = cash.findIndex((c) => c < 0);
  const firstProfit = is.ebitda.findIndex((v) => v > 0);
  const lastLoss = is.ebitda.findLastIndex((v) => v <= 0);
  const sustained = lastLoss === is.ebitda.length - 1 ? -1 : lastLoss + 1;
  const revY = sumByYear(is.totalRevenue);
  const gpY = sumByYear(is.grossProfit);
  const ebitdaY = sumByYear(is.ebitda);
  const lastRev = revY.at(-1) ?? 0;
  return {
    years: revY.length,
    revenueByYear: revY,
    ebitdaByYear: ebitdaY,
    netIncomeByYear: sumByYear(is.netIncome),
    endingCashByYear: endOfYear(cash),
    totalRevenue: total(is.totalRevenue),
    totalEbitda: total(is.ebitda),
    totalNetIncome: total(is.netIncome),
    endingCash: cash.at(-1) ?? 0,
    minCash,
    minCashMonth: cash.indexOf(minCash),
    cashNegativeMonth: negative === -1 ? null : negative,
    fundingNeed: Math.max(0, -minCash),
    firstProfitMonth: firstProfit === -1 ? null : firstProfit,
    sustainedProfitMonth: sustained === -1 ? null : sustained,
    finalGrossMargin: lastRev === 0 ? 0 : (gpY.at(-1) ?? 0) / lastRev,
    finalEbitdaMargin: lastRev === 0 ? 0 : (ebitdaY.at(-1) ?? 0) / lastRev,
    revenueGrowthMultiple: revY[0] ? lastRev / revY[0] : 0,
  };
}

export interface RatioRow {
  key: string;
  label: string;
  /** Share of revenue per year (decimals). */
  values: number[];
  strong: boolean;
}

/** Cost structure and margins per year, each as a share of that year's revenue. */
export function costStructure(calc: CalculatedModel): RatioRow[] {
  const is = calc.incomeStatement;
  const rev = sumByYear(is.totalRevenue);
  const share = (series: number[]) => sumByYear(series).map((v, y) => (rev[y] === 0 ? 0 : v / rev[y]));
  return [
    { key: "cogs", label: "Direct costs (COGS)", values: share(is.cogs), strong: false },
    { key: "gm", label: "Gross margin", values: share(is.grossProfit), strong: true },
    { key: "rnd", label: "R&D", values: share(is.opexRnd), strong: false },
    { key: "sm", label: "Sales & marketing", values: share(is.opexSm), strong: false },
    { key: "ga", label: "General & admin", values: share(is.opexGa), strong: false },
    { key: "ebitda", label: "EBITDA margin", values: share(is.ebitda), strong: true },
    { key: "ni", label: "Net margin", values: share(is.netIncome), strong: true },
  ];
}
