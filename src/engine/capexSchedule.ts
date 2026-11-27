import type { CapexItem, MonthlySeries } from "@/types/model";
import { cumulative, fromFn, sub, sumAll, zeros } from "./series";

export interface CapexLine {
  id: string;
  name: string;
  enabled: boolean;
  additions: MonthlySeries;
  depreciation: MonthlySeries;
}

export interface CapexSchedule {
  byItem: CapexLine[];
  additions: MonthlySeries;
  depreciation: MonthlySeries;
  grossPPE: MonthlySeries;
  accumulatedDepreciation: MonthlySeries;
  netPPE: MonthlySeries;
}

/**
 * Straight-line depreciation: amount / usefulLife per month, starting the month
 * AFTER purchase and running for exactly usefulLifeMonths (may extend past the horizon).
 */
export function capexLine(item: CapexItem, months: number): CapexLine {
  const base = { id: item.id, name: item.name, enabled: item.enabled };
  if (!item.enabled) return { ...base, additions: zeros(months), depreciation: zeros(months) };

  const monthly = item.amount / item.usefulLifeMonths;
  const firstDep = item.purchaseMonth + 1;
  const lastDep = item.purchaseMonth + item.usefulLifeMonths;
  return {
    ...base,
    additions: fromFn(months, (m) => (m === item.purchaseMonth ? item.amount : 0)),
    depreciation: fromFn(months, (m) => (m >= firstDep && m <= lastDep ? monthly : 0)),
  };
}

export function buildCapexSchedule(items: CapexItem[], months: number): CapexSchedule {
  const byItem = items.map((i) => capexLine(i, months));
  const additions = sumAll(byItem.map((l) => l.additions), months);
  const depreciation = sumAll(byItem.map((l) => l.depreciation), months);
  const grossPPE = cumulative(additions);
  const accumulatedDepreciation = cumulative(depreciation);
  return {
    byItem,
    additions,
    depreciation,
    grossPPE,
    accumulatedDepreciation,
    netPPE: sub(grossPPE, accumulatedDepreciation),
  };
}
