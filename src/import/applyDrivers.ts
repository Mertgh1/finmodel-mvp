import { flatRule, growthRule, zeroRule } from "@/engine/rules";
import { defaultRamp, newId } from "@/store/factories";
import type { DirectCost, ModelState, RevenueDriver, Rule, Season } from "@/types/model";
import { CURVE, DIRECT, fromPct, MODEL, OFFERING, raiseOf, reverse } from "./mapping";
import type { ImportIssue, ImportRow, Value } from "./read";
import { MONTH_NAMES } from "./spec";

/** Rows of 'Revenue drivers', 'Where sold' and 'Direct costs' → revenue drivers. */

const num = (v: Value, fallback: number) => (typeof v === "number" ? v : fallback);
const str = (v: Value) => (typeof v === "string" ? v : "");

/** "Nov, Dec" / "11,12" / "November" → month indexes. */
export function parseMonths(text: string): number[] | null {
  if (!text.trim()) return [];
  const out: number[] = [];
  for (const part of text.split(/[,;/\s]+/).filter(Boolean)) {
    const n = Number(part);
    const idx = Number.isInteger(n) ? n - 1 : MONTH_NAMES.findIndex((m) => part.toLowerCase().startsWith(m.toLowerCase()));
    if (idx < 0 || idx > 11) return null;
    if (!out.includes(idx)) out.push(idx);
  }
  return out.sort((a, b) => a - b);
}

/** Keep a rule the user built in the app when the template's simple numbers did not change it. */
export function keepOrBuild(existing: Rule | undefined, value: number, raise: number, start: number): Rule {
  if (existing && existing.startValue === value && raiseOf(existing) === raise && existing.startMonth === start) return existing;
  return raise ? growthRule(value, raise, "annual_step", start) : flatRule(value, start);
}

export function applyDrivers(
  state: ModelState, rows: { drivers: ImportRow[]; sold: ImportRow[]; direct: ImportRow[] }, unitId: (name: string) => string, issues: ImportIssue[],
): RevenueDriver[] {
  const byName = new Map<string, ImportRow>();
  for (const r of rows.drivers) {
    const key = str(r.values.name).toLowerCase();
    if (byName.has(key)) issues.push({ sheet: "Revenue drivers", row: r.row, message: `Two drivers are named "${str(r.values.name)}": names must be unique` });
    byName.set(key, r);
  }
  for (const r of [...rows.sold, ...rows.direct]) {
    if (!byName.has(str(r.values.driver).toLowerCase())) {
      issues.push({ sheet: rows.sold.includes(r) ? "Where sold" : "Direct costs", row: r.row, message: `No revenue driver named "${str(r.values.driver)}"` });
    }
  }

  return rows.drivers.map((r): RevenueDriver => {
    const v = r.values;
    const old = state.revenueDrivers.find((d) => d.id === v.id);
    const name = str(v.name);
    const offering = reverse(OFFERING, v.offering) ?? "product";
    const type = reverse(MODEL, v.model) ?? "unit_price_volume";
    const sold = rows.sold.filter((x) => str(x.values.driver).toLowerCase() === name.toLowerCase());
    const deployments = sold.length
      ? sold.map((x) => ({ unitId: unitId(str(x.values.unit)), openMonth: Math.max(0, num(x.values.open, 1) - 1), scalePct: num(x.values.size, 100) }))
      : old?.deployments ?? [];
    if (!deployments.length) issues.push({ sheet: "Where sold", row: null, message: `"${name}" needs at least one row on 'Where sold'` });
    const firstOpen = deployments.length ? Math.min(...deployments.map((x) => x.openMonth)) : 0;

    const custom = v.growth === "Custom rule";
    if (custom && !old) issues.push({ sheet: "Revenue drivers", row: r.row, message: `"${name}": 'Custom rule' needs an existing driver (keep its ID); use Ramp-up for new drivers` });
    const base = old?.ramp ?? defaultRamp(offering, type);
    const ramp = {
      matureValue: num(v.mature, base.matureValue), startPct: num(v.startPct, base.startPct), monthsToMature: num(v.months, base.monthsToMature),
      shape: reverse(CURVE, v.curve) ?? base.shape, matureGrowthPct: num(v.growthPct, base.matureGrowthPct),
    };
    const on = parseMonths(str(v.onMonths));
    const off = parseMonths(str(v.offMonths));
    if (on === null || off === null) issues.push({ sheet: "Revenue drivers", row: r.row, message: "Season months: use month names like Nov, Dec" });
    const season: Season | null = on?.length || off?.length
      ? { onMonths: on ?? [], offMonths: (off ?? []).filter((m) => !(on ?? []).includes(m)), onPct: num(v.onPct, 20), offPct: num(v.offPct, 20) }
      : null;

    const costRows = rows.direct.filter((x) => str(x.values.driver).toLowerCase() === name.toLowerCase());
    const directCosts: DirectCost[] = rows.direct.length === 0 ? old?.directCosts ?? [] : costRows.map((x) => {
      const kind = reverse(DIRECT, x.values.kind) ?? "per_unit";
      const prev = old?.directCosts.find((c) => c.id === x.values.id);
      const value = kind === "percent_of_revenue" ? fromPct(num(x.values.value, 0)) : num(x.values.value, 0);
      return {
        id: prev?.id ?? newId("dc"), name: str(x.values.name), kind,
        rule: keepOrBuild(prev?.rule, value, num(x.values.raise, 0), Math.max(0, num(x.values.start, firstOpen + 1) - 1)),
        minutesPerUnit: kind === "labor" ? num(x.values.minutes, 30) : 0,
      };
    });

    const monthly = type === "monthly_direct";
    return {
      id: old?.id ?? newId("rev"), name, enabled: v.enabled !== false, offering, type,
      deployments: deployments.length ? deployments : [{ unitId: state.businessUnits[0].id, openMonth: 0, scalePct: 100 }],
      growthMode: custom && old ? "rule" : "ramp", ramp, season,
      price: monthly ? zeroRule() : keepOrBuild(old?.price, num(v.price, old?.price.startValue ?? 0), num(v.priceRaise, 0), old?.price.startMonth ?? firstOpen),
      volume: old?.volume ?? zeroRule(),
      amount: old?.amount ?? zeroRule(),
      directCosts,
    };
  });
}
