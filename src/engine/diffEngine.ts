import { formatDelta } from "@/lib/format";
import type { ModelState } from "@/types/model";
import { endOfYear, sumByYear, type YearValues } from "./annualSummary";
import type { CalculatedModel } from "./types";
import { allStatementRows } from "./views";

export type AuditMetric = "totalRevenue" | "ebitda" | "netIncome" | "capex" | "endingCash";

export const AUDIT_METRICS: { metric: AuditMetric; label: string }[] = [
  { metric: "totalRevenue", label: "Revenue" },
  { metric: "ebitda", label: "EBITDA" },
  { metric: "netIncome", label: "Net Income" },
  { metric: "capex", label: "CapEx" },
  { metric: "endingCash", label: "Ending Cash" },
];

export type YearSummary = Record<AuditMetric, YearValues>;

export interface MetricImpact {
  metric: AuditMetric;
  metricLabel: string;
  /** Model year, 1-based (1…5). */
  year: number;
  prev: number;
  next: number;
  delta: number;
  /** e.g. "Y1 EBITDA +$12,000" */
  formatted: string;
}

export interface AuditLogEntry {
  id: string;
  /** Epoch milliseconds. */
  timestamp: number;
  actionLabel: string;
  /** Non-zero per-year deltas, ordered by metric then year. */
  impacts: MetricImpact[];
  /** Statement line-item keys (see engine/views) whose values changed in any month. */
  changedMetrics: string[];
  /** Plain-English explanation attached later by the AI co-pilot. */
  note?: string;
  /** Assumptions the AI co-pilot inferred when it generated this change. */
  filledGaps?: string[];
}

/** Deltas smaller than half a cent are float noise, not impacts. */
export const IMPACT_TOLERANCE = 0.005;
/** Per-month tolerance when deciding whether a line item changed. */
export const LINE_TOLERANCE = 1e-6;

/** Per-year totals (flows) and closing balances (cash). */
export function summarizeYears(calc: CalculatedModel): YearSummary {
  return {
    totalRevenue: sumByYear(calc.incomeStatement.totalRevenue),
    ebitda: sumByYear(calc.incomeStatement.ebitda),
    netIncome: sumByYear(calc.incomeStatement.netIncome),
    capex: sumByYear(calc.schedules.capex.additions),
    endingCash: endOfYear(calc.balanceSheet.cash),
  };
}

/** Keys of statement rows that differ between two calculations (incl. added/removed rows). */
export function changedLineItems(prev: CalculatedModel, next: CalculatedModel): string[] {
  const prevRows = new Map(allStatementRows(prev).map((r) => [r.key, r.values]));
  const nextRows = new Map(allStatementRows(next).map((r) => [r.key, r.values]));
  const keys = new Set([...prevRows.keys(), ...nextRows.keys()]);
  const changed: string[] = [];
  for (const key of keys) {
    const a = prevRows.get(key);
    const b = nextRows.get(key);
    if (!a || !b) {
      if ((a ?? b)!.length > 0) changed.push(key); // ignore section headers
      continue;
    }
    if (a.some((v, m) => Math.abs(v - b[m]) > LINE_TOLERANCE)) changed.push(key);
  }
  return changed;
}

export function computeImpacts(prev: YearSummary, next: YearSummary, currency: string): MetricImpact[] {
  return AUDIT_METRICS.flatMap(({ metric, label }) =>
    next[metric].flatMap((nextValue, y) => {
      const prevValue = prev[metric][y] ?? 0; // horizon may have grown
      const delta = nextValue - prevValue;
      if (Math.abs(delta) < IMPACT_TOLERANCE) return [];
      const year = y + 1;
      return [{
        metric,
        metricLabel: label,
        year,
        prev: prevValue,
        next: nextValue,
        delta,
        formatted: `Y${year} ${label} ${formatDelta(delta, currency)}`,
      }];
    }),
  );
}

const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/**
 * Audit entry describing what `actionLabel` did to the model, or null when nothing changed
 * (identical inputs and outputs). Pure apart from `id`/`timestamp`, which callers may pin
 * via `meta` (tests do).
 */
export function computeModelDiff(
  prevState: ModelState,
  nextState: ModelState,
  prevCalc: CalculatedModel,
  nextCalc: CalculatedModel,
  actionLabel: string,
  meta: { id?: string; timestamp?: number } = {},
): AuditLogEntry | null {
  const changedMetrics = changedLineItems(prevCalc, nextCalc);
  const inputsChanged = JSON.stringify(prevState) !== JSON.stringify(nextState);
  if (!inputsChanged && changedMetrics.length === 0) return null;

  return {
    id: meta.id ?? newId(),
    timestamp: meta.timestamp ?? Date.now(),
    actionLabel,
    impacts: computeImpacts(summarizeYears(prevCalc), summarizeYears(nextCalc), nextState.config.currency),
    changedMetrics,
  };
}
