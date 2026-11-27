import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { flatRule, growthRule, zeroRule } from "@/engine/rules";
import { ModelStateSchema, type CostDriver, type ModelState, type RevenueDriver, type Rule } from "@/types/model";
import { SEASON_PRESETS, type SetupAnswers, type StreamAnswer } from "./answers";

/**
 * Guided-setup answers → a complete rule-based model. Pure: no I/O, no randomness.
 * Every answer becomes a visible, editable rule, so nothing the user sees is a black box.
 */

const withSeason = (rule: Rule, s: StreamAnswer): Rule => ({ ...rule, seasonality: SEASON_PRESETS[s.season].values });

function streamToDriver(s: StreamAnswer): RevenueDriver {
  const base = { id: s.id, name: s.name.trim(), enabled: true };
  const volumeRule = withSeason(growthRule(s.startVolume, s.growthPct, s.growthBasis, s.startMonth), s);
  const priceRule = growthRule(s.price, s.priceRaisePct, "annual_step", s.startMonth);
  switch (s.kind) {
    case "units":
      return { ...base, type: "unit_price_volume", price: priceRule, volume: volumeRule, amount: zeroRule() };
    case "subscription":
      return { ...base, type: "recurring_mrr", price: priceRule, volume: volumeRule, amount: zeroRule() };
    case "monthly":
      return {
        ...base, type: "monthly_direct", price: zeroRule(), volume: zeroRule(),
        amount: withSeason(growthRule(s.startAmount, s.growthPct, s.growthBasis, s.startMonth), s),
      };
  }
}

/** The direct cost of a stream, tied to that stream only. */
function directCost(s: StreamAnswer): CostDriver | null {
  if (s.directCost === "none" || s.directCostValue === 0) return null;
  // A per-unit cost needs units: monthly streams fall back to a share of revenue.
  const perUnit = s.directCost === "per_unit" && s.kind !== "monthly";
  return {
    id: `${s.id}-cogs`,
    name: `${s.name.trim()} direct costs`,
    enabled: true,
    category: "cogs",
    type: perUnit ? "per_unit_sold" : "percent_of_revenue",
    rule: flatRule(perUnit ? s.directCostValue : s.directCostValue / 100, s.startMonth),
    linkedStreamIds: [s.id],
  };
}

export function buildModelFromAnswers(a: SetupAnswers): ModelState {
  const streams = a.streams.map(streamToDriver);
  const directCosts = a.streams.map(directCost).filter((c): c is CostDriver => c !== null);
  const operating: CostDriver[] = a.costs.filter((c) => c.include && c.amount > 0).map((c) => ({
    id: c.id,
    name: c.name.trim(),
    enabled: true,
    category: c.category,
    type: c.kind === "percent" ? "percent_of_revenue" : "fixed_monthly",
    rule: c.kind === "percent"
      ? flatRule(c.amount / 100, c.startMonth)
      : growthRule(c.amount, c.raisePct, "annual_step", c.startMonth),
    linkedStreamIds: [],
  }));

  return ModelStateSchema.parse({
    business: { name: a.businessName.trim(), description: a.description.trim() },
    config: {
      startDate: a.startDate,
      currency: a.currency,
      horizonYears: a.horizonYears,
      corporateTaxRate: a.taxPct / 100,
      dsoDays: a.dsoDays,
      dpoDays: a.dpoDays,
      initialCash: a.initialCash,
    },
    revenueDrivers: streams,
    costDrivers: [...directCosts, ...operating],
    capexItems: a.capex.filter((c) => c.amount > 0).map((c) => ({
      id: c.id, name: c.name.trim(), enabled: true, purchaseMonth: c.month, amount: c.amount,
      usefulLifeMonths: Math.max(1, Math.round(c.lifeYears * 12)),
    })),
    debtItems: a.loans.filter((l) => l.amount > 0).map((l) => ({
      id: l.id, name: l.name.trim(), enabled: true, principal: l.amount, annualInterestRate: l.ratePct / 100,
      startMonth: l.month, termMonths: Math.max(1, Math.round(l.termYears * 12)),
    })),
    // Standard downside / upside tests; tuned on the Scenarios page.
    scenarios: structuredClone(DEFAULT_MODEL_STATE.scenarios),
  });
}

/** An empty model carrying only the brief and settings (the starting point for an AI draft). */
export function emptyModelFromAnswers(a: SetupAnswers): ModelState {
  return buildModelFromAnswers({ ...a, streams: [], costs: [], capex: [], loans: [] });
}

