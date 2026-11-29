import type { MonthlySeries, ResolvedModel } from "@/types/model";
import { cumulative, fromFn, sub, sumAll, zeros } from "./series";

type Asset = ResolvedModel["assets"][number];

export interface CapexLine {
  id: string;
  name: string;
  enabled: boolean;
  unitId: string;
  category: string;
  additions: MonthlySeries;
  depreciation: MonthlySeries;
  /** Book value at each month end (0 before purchase). */
  netBookValue: MonthlySeries;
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
 * Monthly depreciation for one asset, starting the month AFTER purchase and ending with the
 * book value at its salvage value after `usefulLifeMonths`.
 * - straight_line: (cost − salvage) / life each month.
 * - declining_balance: book value × annual rate / 12, switching to straight-line on the
 *   remaining value once that is larger, so the asset is always fully depreciated on time.
 */
export function depreciationFor(a: Asset, months: number): MonthlySeries {
  const out = zeros(months);
  const base = Math.max(0, a.cost - a.salvageValue);
  const first = a.purchaseMonth + 1;
  const last = a.purchaseMonth + a.usefulLifeMonths;
  let nbv = a.cost;
  for (let m = first; m <= Math.min(last, months - 1); m++) {
    const remainingMonths = last - m + 1;
    const toSalvage = Math.max(0, nbv - a.salvageValue);
    const dep = a.method === "straight_line"
      ? base / a.usefulLifeMonths
      : Math.min(toSalvage, Math.max((nbv * a.decliningRatePct) / 100 / 12, toSalvage / remainingMonths));
    out[m] = dep;
    nbv -= dep;
  }
  return out;
}

export function capexLine(a: Asset, months: number): CapexLine {
  const base = { id: a.id, name: a.name, enabled: a.enabled, unitId: a.unitId, category: a.category };
  if (!a.enabled) return { ...base, additions: zeros(months), depreciation: zeros(months), netBookValue: zeros(months) };
  const additions = fromFn(months, (m) => (m === a.purchaseMonth ? a.cost : 0));
  const depreciation = depreciationFor(a, months);
  return { ...base, additions, depreciation, netBookValue: sub(cumulative(additions), cumulative(depreciation)) };
}

export function buildCapexSchedule(assets: Asset[], months: number): CapexSchedule {
  const byItem = assets.map((a) => capexLine(a, months));
  const additions = sumAll(byItem.map((l) => l.additions), months);
  const depreciation = sumAll(byItem.map((l) => l.depreciation), months);
  const grossPPE = cumulative(additions);
  const accumulatedDepreciation = cumulative(depreciation);
  return { byItem, additions, depreciation, grossPPE, accumulatedDepreciation, netPPE: sub(grossPPE, accumulatedDepreciation) };
}
