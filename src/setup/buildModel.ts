import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { flatRule, growthRule, zeroRule } from "@/engine/rules";
import { MODEL_VERSION, ModelStateSchema, type ModelState, type RevenueDriver, type Rule } from "@/types/model";
import { CENTRAL_UNIT, type DirectCostAnswer, type RoleAnswer, type SetupAnswers, type StreamAnswer } from "./answers";

/**
 * Guided-setup answers → a complete rule-based model. Pure: no I/O, no randomness.
 * Every answer becomes a visible, editable rule, so nothing the user sees is a black box.
 */


function directCost(c: DirectCostAnswer, s: StreamAnswer) {
  const value = c.kind === "percent_of_revenue" ? c.value / 100 : c.value;
  return {
    id: c.id, name: c.name.trim(), kind: c.kind,
    rule: growthRule(value, c.raisePct, "annual_step", firstOpening(s)),
    minutesPerUnit: c.kind === "labor" ? c.minutes : 0,
  };
}

/** Earliest opening month across the units selling a stream (prices and cost rates start then). */
const firstOpening = (s: StreamAnswer) => Math.min(...s.openings.map((o) => o.openMonth));

function streamToDriver(s: StreamAnswer): RevenueDriver {
  // Monthly-amount drivers have no units: unit-based costs cannot apply to them.
  const costs = s.directCosts.filter((c) => s.kind !== "monthly" || c.kind === "percent_of_revenue" || c.kind === "fixed_monthly");
  const type = s.kind === "units" ? "unit_price_volume" : s.kind === "subscription" ? "recurring_mrr" : "monthly_direct";
  const start = firstOpening(s);
  return {
    id: s.id, name: s.name.trim(), enabled: true, offering: s.offering, type,
    deployments: s.openings.map((o) => ({ unitId: o.unitId, openMonth: o.openMonth, scalePct: o.scalePct })),
    growthMode: "ramp",
    ramp: { matureValue: s.mature, startPct: s.startPct, monthsToMature: s.monthsToMature, shape: s.shape, matureGrowthPct: s.matureGrowthPct },
    season: s.season,
    price: type === "monthly_direct" ? zeroRule() : growthRule(s.price, s.priceRaisePct, "annual_step", start),
    volume: zeroRule(),
    amount: zeroRule(),
    directCosts: costs.map((c) => directCost(c, s)),
  };
}

function headcount(r: RoleAnswer): Rule {
  const rule = flatRule(r.headcount, r.startMonth);
  return r.laterHeadcount === null || r.laterMonth <= r.startMonth ? rule
    : { ...rule, phases: [{ fromMonth: r.laterMonth, growthPct: 0, basis: "monthly", resetValue: r.laterHeadcount }] };
}

export function buildModelFromAnswers(a: SetupAnswers): ModelState {
  return ModelStateSchema.parse({
    version: MODEL_VERSION,
    business: { name: a.businessName.trim(), description: a.description.trim() },
    config: {
      startDate: a.startDate, currency: a.currency, horizonYears: a.horizonYears, corporateTaxRate: a.taxPct / 100,
      dsoDays: a.dsoDays, dpoDays: a.dpoDays, initialCash: a.initialCash, minCashBuffer: a.minCashBuffer,
      allocation: a.units.length > 1 ? "revenue_share" : "none",
    },
    businessUnits: [
      ...a.units.map((u) => ({ id: u.id, name: u.name.trim(), central: false })),
      { ...CENTRAL_UNIT, central: true },
    ],
    revenueDrivers: a.streams.map(streamToDriver),
    costDrivers: a.costs.filter((c) => c.include && c.amount > 0).map((c) => ({
      id: c.id, name: c.name.trim(), enabled: true, unitId: c.unitId, category: c.category,
      type: c.kind === "percent" ? "percent_of_revenue" : "fixed_monthly",
      rule: c.kind === "percent" ? flatRule(c.amount / 100, c.startMonth) : growthRule(c.amount, c.raisePct, "annual_step", c.startMonth),
      revenueScope: "unit",
    })),
    payroll: a.roles.filter((r) => r.headcount > 0 || (r.laterHeadcount ?? 0) > 0).map((r) => ({
      id: r.id, title: r.title.trim(), enabled: true, unitId: r.unitId, category: r.category, headcount: headcount(r),
      monthlySalary: r.monthlySalary, annualRaisePct: r.raisePct, employerCostPct: r.employerPct,
    })),
    assets: a.assets.filter((x) => x.cost > 0).map((x) => ({
      id: x.id, name: x.name.trim(), enabled: true, unitId: x.unitId, category: x.category.trim() || "Equipment",
      purchaseMonth: x.month, cost: x.cost, usefulLifeMonths: Math.max(1, Math.round(x.lifeYears * 12)), method: x.method,
      decliningRatePct: x.method === "declining_balance" ? x.ratePct : 0, salvageValue: Math.min(x.salvage, x.cost),
    })),
    debtItems: a.loans.filter((l) => l.amount > 0).map((l) => ({
      id: l.id, name: l.name.trim(), enabled: true, principal: l.amount, annualInterestRate: l.ratePct / 100,
      startMonth: l.month, termMonths: Math.max(1, Math.round(l.termYears * 12)),
    })),
    // Standard downside / upside tests; tuned on the Scenarios page.
    scenarios: structuredClone(DEFAULT_MODEL_STATE.scenarios),
    cashActuals: [],
  });
}

/** An empty model carrying only the brief, settings and units (the starting point for an AI draft). */
export function emptyModelFromAnswers(a: SetupAnswers): ModelState {
  return buildModelFromAnswers({ ...a, streams: [], costs: [], roles: [], assets: [], loans: [] });
}
