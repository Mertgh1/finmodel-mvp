import type { GrowthBasis, MonthlySeries, Rule, RulePhase } from "@/types/model";

/**
 * Rule evaluation: the heart of the modelling process. A rule says where a value starts,
 * how it grows (phases), optional seasonality, when it ends, and any manual cell overrides.
 * Pure and deterministic: the same rule always produces the same months.
 */

export interface RuleContext {
  months: number;
  /** Calendar month (0 = Jan) of model month 0, for seasonality. */
  firstCalendarMonth: number;
}

export function ruleContext(startDate: string, months: number): RuleContext {
  return { months, firstCalendarMonth: Number(startDate.split("-")[1]) - 1 };
}

/** One month of growth under a basis. `monthsSinceStart` counts from the rule's start month. */
function grow(value: number, phase: RulePhase | undefined, monthsSinceStart: number): number {
  if (!phase || phase.growthPct === 0) return value;
  const r = phase.growthPct / 100;
  switch (phase.basis) {
    case "monthly":
      return value * (1 + r);
    case "annual_smooth":
      return value * (1 + r) ** (1 / 12);
    case "annual_step":
      return monthsSinceStart % 12 === 0 ? value * (1 + r) : value;
  }
}

/** The rule's underlying level each month, before seasonality and overrides (0 outside its window). */
export function ruleBase(rule: Rule, months: number): MonthlySeries {
  const phases = [...rule.phases].sort((a, b) => a.fromMonth - b.fromMonth);
  const out = new Array<number>(months).fill(0);
  const last = rule.endMonth === null ? months - 1 : Math.min(rule.endMonth, months - 1);
  let value = rule.startValue;
  for (let m = rule.startMonth; m <= last; m++) {
    if (m > rule.startMonth) {
      // Phase in force this month: the last one that has started.
      const active = phases.findLast((p) => p.fromMonth <= m);
      value = active && active.fromMonth === m && active.resetValue !== null
        ? active.resetValue // a new level, e.g. a price change
        : grow(value, active, m - rule.startMonth);
    }
    out[m] = value;
  }
  return out;
}

/** Final monthly values: base level × seasonality, then manual overrides win. */
export function evaluateRule(rule: Rule, ctx: RuleContext): MonthlySeries {
  const base = ruleBase(rule, ctx.months);
  const values = rule.seasonality
    ? base.map((v, m) => v * rule.seasonality![(ctx.firstCalendarMonth + m) % 12])
    : base;
  for (const o of rule.overrides) if (o.month < ctx.months) values[o.month] = o.value;
  return values;
}

/** Months whose value comes from a manual override (for highlighting in the model sheet). */
export const overriddenMonths = (rule: Rule): Set<number> => new Set(rule.overrides.map((o) => o.month));

/* ------------------------------ Rule builders ------------------------------ */

export const BASIS_LABEL: Record<GrowthBasis, string> = {
  monthly: "per month",
  annual_smooth: "per year (smoothed)",
  annual_step: "per year (step each anniversary)",
};

/** Flat value from a month onward. */
export const flatRule = (value: number, startMonth = 0): Rule => ({
  startMonth, startValue: value, phases: [], endMonth: null, seasonality: null, overrides: [],
});

/** Value from a month onward, growing at one rate. */
export const growthRule = (value: number, growthPct: number, basis: GrowthBasis = "monthly", startMonth = 0): Rule => ({
  ...flatRule(value, startMonth),
  phases: growthPct === 0 ? [] : [{ fromMonth: startMonth, growthPct, basis, resetValue: null }],
});

/** A rule that is zero everywhere (unused fields). */
export const zeroRule = (): Rule => flatRule(0);

/** Replace (or add) the manual value for one month; null removes the override. */
export function setOverride(rule: Rule, month: number, value: number | null): Rule {
  const rest = rule.overrides.filter((o) => o.month !== month);
  return { ...rule, overrides: value === null ? rest : [...rest, { month, value }].sort((a, b) => a.month - b.month) };
}
