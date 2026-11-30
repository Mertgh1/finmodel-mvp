import type { CashLine, CostCategory, DirectCostKind, ModelState, RampShape, Rule } from "@/types/model";
import { CHOICES, MONTH_NAMES, type SheetId } from "./spec";

/** Two-way mapping between model values and the template's words. */

export const OFFERING = { product: "Product", service: "Service" } as const;
export const MODEL = { unit_price_volume: "Price × volume", recurring_mrr: "Subscription", monthly_direct: "Monthly amount" } as const;
export const CURVE: Record<RampShape, string> = { fast_then_slow: "Fast then slow", s_curve: "S-curve", linear: "Straight line" };
export const DIRECT: Record<DirectCostKind, string> = { per_unit: "Per unit", percent_of_revenue: "% of revenue", labor: "Staff time", fixed_monthly: "Fixed per month" };
export const CATEGORY: Record<CostCategory, string> = { cogs: "Cost of sales", opex_rnd: "R&D", opex_sm: "Sales & marketing", opex_ga: "General & admin" };
export const METHOD = { straight_line: "Straight-line", declining_balance: "Declining balance" } as const;
export const CASH_COLUMNS: CashLine[] = [
  "receipts", "otherInflows", "directCosts", "payroll", "operatingExpenses", "interest", "tax", "capex", "loanDrawdowns", "loanRepayments",
];

export const reverse = <K extends string>(map: Record<K, string>, label: unknown): K | undefined =>
  (Object.keys(map) as K[]).find((k) => map[k].toLowerCase() === String(label ?? "").trim().toLowerCase());

/** Percent typed in the template → decimal, without float noise (2.9 → 0.029). */
export const fromPct = (p: number) => Number((p / 100).toPrecision(12));

export const yesNo = (v: boolean) => (v ? CHOICES.yesNo[0] : CHOICES.yesNo[1]);
export const monthsText = (ms: number[]) => ms.map((m) => MONTH_NAMES[m]).join(", ");

/** Yearly raise of a rule if it is a simple "start value + yearly step" rule, else 0. */
export const raiseOf = (r: Rule) => (r.phases.length === 1 && r.phases[0].basis === "annual_step" ? r.phases[0].growthPct : 0);

export type Cell = string | number | null;
export type SheetRows = Record<SheetId, Record<string, Cell>[]>;

/** The current model as template rows (so users edit their own numbers, not a blank form). */
export function modelToRows(s: ModelState): SheetRows {
  const unit = (id: string) => s.businessUnits.find((u) => u.id === id)?.name ?? "";
  const pct = (v: number) => Math.round(v * 1e6) / 1e4; // decimal → percent, without float noise
  const m1 = (m: number) => m + 1;
  return {
    drivers: s.revenueDrivers.map((d) => ({
      id: d.id, name: d.name, offering: OFFERING[d.offering], model: MODEL[d.type], growth: d.growthMode === "ramp" ? "Ramp-up" : "Custom rule",
      mature: d.growthMode === "ramp" ? d.ramp.matureValue : null, startPct: d.growthMode === "ramp" ? d.ramp.startPct : null,
      months: d.growthMode === "ramp" ? d.ramp.monthsToMature : null, curve: d.growthMode === "ramp" ? CURVE[d.ramp.shape] : null,
      growthPct: d.growthMode === "ramp" ? d.ramp.matureGrowthPct : null,
      onMonths: d.season ? monthsText(d.season.onMonths) : null, onPct: d.season?.onPct ?? null,
      offMonths: d.season ? monthsText(d.season.offMonths) : null, offPct: d.season?.offPct ?? null,
      price: d.type === "monthly_direct" ? null : d.price.startValue, priceRaise: d.type === "monthly_direct" ? null : raiseOf(d.price),
      enabled: yesNo(d.enabled),
    })),
    sold: s.revenueDrivers.flatMap((d) => d.deployments.map((x) => ({ driver: d.name, unit: unit(x.unitId), open: m1(x.openMonth), size: x.scalePct }))),
    direct: s.revenueDrivers.flatMap((d) => d.directCosts.map((c) => ({
      driver: d.name, id: c.id, name: c.name, kind: DIRECT[c.kind],
      value: c.kind === "percent_of_revenue" ? pct(c.rule.startValue) : c.rule.startValue,
      minutes: c.kind === "labor" ? c.minutesPerUnit : null, raise: raiseOf(c.rule), start: m1(c.rule.startMonth),
    }))),
    costs: s.costDrivers.map((c) => ({
      id: c.id, name: c.name, unit: unit(c.unitId), category: CATEGORY[c.category], type: c.type === "fixed_monthly" ? CHOICES.costType[0] : CHOICES.costType[1],
      value: c.type === "percent_of_revenue" ? pct(c.rule.startValue) : c.rule.startValue,
      scope: c.revenueScope === "company" ? "Company" : "This unit", start: m1(c.rule.startMonth), raise: raiseOf(c.rule), enabled: yesNo(c.enabled),
    })),
    payroll: s.payroll.map((p) => {
      const step = p.headcount.phases.find((x) => x.resetValue !== null);
      return {
        id: p.id, title: p.title, unit: unit(p.unitId), category: CATEGORY[p.category], headcount: p.headcount.startValue,
        start: m1(p.headcount.startMonth), later: step?.resetValue ?? null, laterMonth: step ? m1(step.fromMonth) : null,
        salary: p.monthlySalary, raise: p.annualRaisePct, employer: p.employerCostPct, enabled: yesNo(p.enabled),
      };
    }),
    assets: s.assets.map((a) => ({
      id: a.id, name: a.name, unit: unit(a.unitId), category: a.category, cost: a.cost, month: m1(a.purchaseMonth), life: a.usefulLifeMonths,
      method: METHOD[a.method], rate: a.decliningRatePct, salvage: a.salvageValue, enabled: yesNo(a.enabled),
    })),
    loans: s.debtItems.map((l) => ({
      id: l.id, name: l.name, principal: l.principal, rate: pct(l.annualInterestRate), month: m1(l.startMonth), term: l.termMonths, enabled: yesNo(l.enabled),
    })),
    actuals: s.cashActuals.map((a) => ({
      month: m1(a.month), ...Object.fromEntries(CASH_COLUMNS.map((k) => [k, a.values[k] ?? null])), closing: a.closingCash,
    })),
  };
}
