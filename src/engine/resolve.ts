import { horizonMonths, type ModelState, type ResolvedModel, type Rule } from "@/types/model";
import { evaluateRule, ruleContext } from "./rules";
import { fromFn, zeros } from "./series";

/**
 * Evaluates every rule in the model into monthly series of the horizon's length.
 * Unused rules for a revenue type resolve to zeros so totals can't pick up stale inputs.
 */
export function resolveModel(state: ModelState): ResolvedModel {
  const months = horizonMonths(state.config);
  const ctx = ruleContext(state.config.startDate, months);
  const ev = (r: Rule) => evaluateRule(r, ctx);

  return {
    config: state.config,
    months,
    businessUnits: state.businessUnits,
    revenueDrivers: state.revenueDrivers.map((d) => {
      const direct = d.type === "monthly_direct";
      return {
        id: d.id, name: d.name, enabled: d.enabled, unitId: d.unitId, offering: d.offering, type: d.type,
        pricePerUnit: direct ? zeros(months) : ev(d.price),
        volume: direct ? zeros(months) : ev(d.volume),
        monthlyAmount: direct ? ev(d.amount) : zeros(months),
        directCosts: d.directCosts.map((c) => ({
          id: c.id, name: c.name, kind: c.kind, monthlyInputs: ev(c.rule), minutesPerUnit: c.minutesPerUnit,
        })),
      };
    }),
    costDrivers: state.costDrivers.map((d) => ({
      id: d.id, name: d.name, enabled: d.enabled, unitId: d.unitId, category: d.category, type: d.type,
      revenueScope: d.revenueScope, monthlyInputs: ev(d.rule),
    })),
    payroll: state.payroll.map((p) => ({
      id: p.id, title: p.title, enabled: p.enabled, unitId: p.unitId, category: p.category,
      headcount: ev(p.headcount),
      // Raises apply on each plan anniversary (Month 13, 25, …).
      salary: fromFn(months, (m) => p.monthlySalary * (1 + p.annualRaisePct / 100) ** Math.floor(m / 12)),
      employerCostPct: p.employerCostPct,
    })),
    assets: state.assets,
    debtItems: state.debtItems,
  };
}
