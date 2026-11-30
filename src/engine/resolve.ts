import { horizonMonths, type ModelState, type ResolvedModel, type Rule } from "@/types/model";
import { rampQuantity } from "./ramp";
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
      const reference = d.growthMode === "ramp"
        ? rampQuantity(d.ramp, d.season, 0, 100, months, ctx.firstCalendarMonth)
        : ev(direct ? d.amount : d.volume);
      return {
        id: d.id, name: d.name, enabled: d.enabled, offering: d.offering, type: d.type, growthMode: d.growthMode,
        pricePerUnit: direct ? zeros(months) : ev(d.price),
        volume: direct ? zeros(months) : reference,
        monthlyAmount: direct ? reference : zeros(months),
        // Each unit: rule mode = the rule × size from its opening month; ramp mode = its own ramp from opening.
        deployments: d.deployments.map((x) => ({
          unitId: x.unitId, openMonth: x.openMonth, scalePct: x.scalePct,
          open: fromFn(months, (m) => (m >= x.openMonth ? 1 : 0)),
          quantity: d.growthMode === "ramp"
            ? rampQuantity(d.ramp, d.season, x.openMonth, x.scalePct, months, ctx.firstCalendarMonth)
            : reference.map((v, m) => (m < x.openMonth ? 0 : x.scalePct === 100 ? v : (v * x.scalePct) / 100)),
        })),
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
