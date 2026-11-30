import { horizonMonths, type ModelState, type Rule, type ScenarioId, type ScenarioLevers } from "@/types/model";
import { calculateModel } from "./calculateModel";
import type { CalculatedModel } from "./types";

/**
 * Scenarios are applied to the base-case RULES (not to the outputs), so every downstream
 * effect (working capital, depreciation, tax, interest, cash) flows through the real model.
 * Pure: the base state is never modified.
 */

export const NEUTRAL_LEVERS: ScenarioLevers = {
  revenueLevelPct: 0, growthChangePct: 0, variableCostChangePct: 0, fixedCostChangePct: 0,
  launchDelayMonths: 0, dsoChangeDays: 0, capexChangePct: 0,
};

/** Scale a rule's level everywhere it is defined (start, new levels, manual months). */
export function scaleRule(rule: Rule, factor: number): Rule {
  if (factor === 1) return rule;
  return {
    ...rule,
    startValue: rule.startValue * factor,
    phases: rule.phases.map((p) => ({ ...p, resetValue: p.resetValue === null ? null : p.resetValue * factor })),
    overrides: rule.overrides.map((o) => ({ ...o, value: o.value * factor })),
  };
}

/** Scale every growth rate in a rule (factor 0.7 = growth 30% slower). */
export const scaleGrowth = (rule: Rule, factor: number): Rule =>
  factor === 1 ? rule : { ...rule, phases: rule.phases.map((p) => ({ ...p, growthPct: p.growthPct * factor })) };

/** Shift a rule later by `months` (start, phases, end and manual months move together). */
export function delayRule(rule: Rule, months: number): Rule {
  if (months === 0) return rule;
  return {
    ...rule,
    startMonth: rule.startMonth + months,
    phases: rule.phases.map((p) => ({ ...p, fromMonth: p.fromMonth + months })),
    endMonth: rule.endMonth === null ? null : rule.endMonth + months,
    overrides: rule.overrides.map((o) => ({ ...o, month: o.month + months })),
  };
}

const pct = (v: number) => 1 + v / 100;

export function applyScenario(state: ModelState, levers: ScenarioLevers): ModelState {
  const level = pct(levers.revenueLevelPct);
  const growth = pct(levers.growthChangePct);
  const firstMonth = (d: ModelState["revenueDrivers"][number]) => Math.min(...d.deployments.map((x) => x.openMonth)) +
    (d.growthMode === "ramp" ? 0 : d.type === "monthly_direct" ? d.amount.startMonth : Math.max(d.price.startMonth, d.volume.startMonth));
  const last = horizonMonths(state.config) - 1;

  return {
    ...state,
    config: { ...state.config, dsoDays: Math.max(0, state.config.dsoDays + levers.dsoChangeDays) },
    revenueDrivers: state.revenueDrivers.map((d) => {
      // Drivers that launch after Month 1 can slip; volume/amount carry demand changes.
      const delay = firstMonth(d) > 0 ? levers.launchDelayMonths : 0;
      const demand = (r: Rule) => delayRule(scaleGrowth(scaleRule(r, level), growth), delay);
      return {
        ...d,
        price: delayRule(d.price, delay),
        volume: demand(d.volume),
        amount: demand(d.amount),
        // Ramp-up drivers: demand scales the mature level; growth speeds or slows ramp and growth.
        ramp: {
          ...d.ramp,
          matureValue: d.ramp.matureValue * level,
          matureGrowthPct: d.ramp.matureGrowthPct * growth,
          monthsToMature: growth > 0 ? Math.min(60, Math.round(d.ramp.monthsToMature / growth)) : 60,
        },
        deployments: d.deployments.map((x) => (x.openMonth > 0 || delay > 0 ? { ...x, openMonth: Math.min(last, x.openMonth + delay) } : x)),
        // A driver's own costs move with it; fixed ones (maintenance) follow the fixed lever.
        directCosts: d.directCosts.map((c) => ({
          ...c,
          rule: delayRule(scaleRule(c.rule, pct(c.kind === "fixed_monthly" ? levers.fixedCostChangePct : levers.variableCostChangePct)), delay),
        })),
      };
    }),
    costDrivers: state.costDrivers.map((c) => ({
      ...c,
      rule: scaleRule(c.rule, pct(c.type === "fixed_monthly" ? levers.fixedCostChangePct : levers.variableCostChangePct)),
    })),
    payroll: state.payroll.map((p) => ({ ...p, monthlySalary: p.monthlySalary * pct(levers.fixedCostChangePct) })),
    assets: state.assets.map((a) => ({ ...a, cost: a.cost * pct(levers.capexChangePct) })),
  };
}

export const leversFor = (state: ModelState, id: ScenarioId): ScenarioLevers =>
  id === "base" ? NEUTRAL_LEVERS : state.scenarios[id];

export const scenarioState = (state: ModelState, id: ScenarioId): ModelState =>
  id === "base" ? state : applyScenario(state, state.scenarios[id]);

export const calculateScenario = (state: ModelState, id: ScenarioId): CalculatedModel =>
  calculateModel(scenarioState(state, id));
