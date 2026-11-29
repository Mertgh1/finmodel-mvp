import type { CashLine, ModelState } from "@/types/model";
import { buildDirectCashFlow, CASH_LINES, netOf } from "./cashDirect";
import type { CalculatedModel } from "./types";

/**
 * Cash monitor: the plan (direct method) next to the actuals the user records, and a
 * re-forecast that starts from the latest real bank balance and follows the plan after it.
 * Lines left blank in a month with actuals are assumed to have gone to plan.
 */

export interface CashMonitorMonth {
  month: number;
  plan: Record<CashLine, number>;
  planNet: number;
  planClosing: number;
  /** Actual amount per line (null = not entered). */
  actual: Record<CashLine, number | null>;
  /** Effect on cash vs plan per line (+ = better than plan); null where no actual was entered. */
  lineVariance: Record<CashLine, number | null>;
  hasActual: boolean;
  /** Net flow using actuals where entered, plan elsewhere (null without actuals). */
  actualNet: number | null;
  /** Bank balance typed in for this month (null = not entered). */
  enteredClosing: number | null;
  /** Change in cash excluding loans received / repaid (operating + investing): the burn. */
  burnNet: number;
  /** Actual net − plan net (null without actuals). */
  netVariance: number | null;
  /** Closing cash: entered balance, else actual/plan flow on top of last month. */
  forecastClosing: number;
  belowBuffer: boolean;
}

export interface CashMonitorSummary {
  /** Last month with any actual recorded (null = none yet). */
  lastActualMonth: number | null;
  /** Cash now: forecast closing of the last actual month (or opening cash). */
  cashNow: number;
  /** Re-forecast minus plan at the last actual month. */
  varianceToPlan: number;
  /** Average monthly cash flow before loans over the last 3 actual months (planned months 1–3 before any actuals). */
  monthlyNet: number;
  /** Months of cash left at the current burn; null when cash is not being burned. */
  runwayMonths: number | null;
  lowest: { value: number; month: number };
  /** First forecast month below the minimum buffer / below zero (null = never). */
  firstBelowBuffer: number | null;
  firstNegative: number | null;
  endingForecast: number;
  endingPlan: number;
}

export interface CashMonitor {
  months: CashMonitorMonth[];
  summary: CashMonitorSummary;
}

const emptyActual = () => Object.fromEntries(CASH_LINES.map((l) => [l.id, null])) as Record<CashLine, number | null>;

export function buildCashMonitor(state: ModelState, calc: CalculatedModel): CashMonitor {
  const plan = buildDirectCashFlow(calc);
  const buffer = state.config.minCashBuffer;
  const byMonth = new Map(state.cashActuals.map((a) => [a.month, a]));
  const months: CashMonitorMonth[] = [];
  let prev = state.config.initialCash;

  for (let m = 0; m < calc.months.length; m++) {
    const planLines = Object.fromEntries(CASH_LINES.map((l) => [l.id, plan.lines[l.id][m]])) as Record<CashLine, number>;
    const record = byMonth.get(m);
    const actual = emptyActual();
    for (const l of CASH_LINES) actual[l.id] = record?.values[l.id] ?? null;
    const hasActual = !!record && (Object.keys(record.values).length > 0 || record.closingCash !== null);
    const actualNet = hasActual ? netOf(Object.fromEntries(CASH_LINES.map((l) => [l.id, actual[l.id] ?? planLines[l.id]]))) : null;
    const enteredClosing = record?.closingCash ?? null;
    const forecastClosing = enteredClosing ?? prev + (actualNet ?? plan.net[m]);
    const value = (id: CashLine) => (hasActual ? actual[id] ?? planLines[id] : planLines[id]);
    const burnNet = forecastClosing - prev - value("loanDrawdowns") + value("loanRepayments");
    const lineVariance = Object.fromEntries(CASH_LINES.map((l) => [l.id, actual[l.id] === null ? null : (actual[l.id]! - planLines[l.id]) * l.sign])) as
      Record<CashLine, number | null>;
    months.push({
      month: m, plan: planLines, planNet: plan.net[m], planClosing: plan.closing[m], actual, lineVariance, hasActual, actualNet, burnNet,
      enteredClosing, netVariance: actualNet === null ? null : actualNet - plan.net[m], forecastClosing,
      belowBuffer: forecastClosing < buffer,
    });
    prev = forecastClosing;
  }

  const actuals = months.filter((x) => x.hasActual);
  const last = actuals.at(-1) ?? null;
  const recent = actuals.slice(-3).map((x) => x.burnNet);
  const basis = recent.length ? recent : months.slice(0, 3).map((x) => x.burnNet);
  const monthlyNet = basis.reduce((a, v) => a + v, 0) / Math.max(1, basis.length);
  const cashNow = last ? last.forecastClosing : state.config.initialCash;
  const closings = months.map((x) => x.forecastClosing);
  const lowestValue = Math.min(...closings);
  const index = (pred: (x: CashMonitorMonth) => boolean) => {
    const i = months.findIndex(pred);
    return i < 0 ? null : i;
  };

  return {
    months,
    summary: {
      lastActualMonth: last?.month ?? null,
      cashNow,
      varianceToPlan: last ? last.forecastClosing - last.planClosing : 0,
      monthlyNet,
      runwayMonths: monthlyNet < 0 ? Math.max(0, cashNow) / -monthlyNet : null,
      lowest: { value: lowestValue, month: closings.indexOf(lowestValue) },
      firstBelowBuffer: index((x) => x.belowBuffer),
      firstNegative: index((x) => x.forecastClosing < 0),
      endingForecast: closings.at(-1) ?? 0,
      endingPlan: plan.closing.at(-1) ?? 0,
    },
  };
}
