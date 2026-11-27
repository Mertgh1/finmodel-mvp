import { z } from "zod";

/**
 * Model inputs are RULES ("from Month 4: $20k, +5%/month, rent +4% every year"), not raw
 * numbers. The engine evaluates rules into monthly series (see engine/rules.ts), so every
 * monthly figure can be traced back to the rule that produced it.
 */

export const HORIZON_YEARS = [3, 4, 5] as const;
export type HorizonYears = (typeof HORIZON_YEARS)[number];
/** Longest supported horizon in months (5 years). */
export const MAX_MONTHS = 60;

/** A series of monthly values (index 0 = first model month). Length = horizon in months. */
export type MonthlySeries = number[];

/** Zero-based month index (0 = Month 1). */
const MonthIndex = z.number().int().min(0).max(MAX_MONTHS - 1);

/* ---------------------------------- Rules ---------------------------------- */

export const GrowthBasisSchema = z.enum(["monthly", "annual_smooth", "annual_step"]);
/** monthly: compounds every month · annual_smooth: yearly rate spread evenly across months ·
 *  annual_step: jumps once every 12 months from the start (rent and salary raises). */
export type GrowthBasis = z.infer<typeof GrowthBasisSchema>;

export const RulePhaseSchema = z.object({
  /** Month this growth phase takes effect. */
  fromMonth: MonthIndex,
  /** Growth rate in percent (5 = +5%, -2 = -2%). */
  growthPct: z.number().finite().min(-100),
  basis: GrowthBasisSchema,
  /** Optional jump to a new level when the phase starts (e.g. a price change). */
  resetValue: z.number().finite().nullable(),
});
export type RulePhase = z.infer<typeof RulePhaseSchema>;

export const RuleSchema = z.object({
  startMonth: MonthIndex,
  startValue: z.number().finite(),
  /** Growth phases in time order; months before the first phase stay flat. */
  phases: z.array(RulePhaseSchema),
  /** Last month the value applies (inclusive); null = runs to the end of the horizon. */
  endMonth: MonthIndex.nullable(),
  /** Optional multipliers by calendar month (Jan…Dec), e.g. Dec 1.4 for a holiday peak. */
  seasonality: z.array(z.number().finite().min(0)).length(12).nullable(),
  /** Manual cell edits that replace the rule's value in specific months. */
  overrides: z.array(z.object({ month: MonthIndex, value: z.number().finite() })),
});
export type Rule = z.infer<typeof RuleSchema>;

/* ------------------------------ Model inputs ------------------------------- */

export const ModelConfigSchema = z.object({
  /** First model month, formatted YYYY-MM. */
  startDate: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM"),
  currency: z.string().length(3).default("USD"),
  horizonYears: z.union([z.literal(3), z.literal(4), z.literal(5)]),
  /** Corporate tax rate as a decimal (0.21 = 21%). */
  corporateTaxRate: z.number().min(0).max(1),
  /** Days sales outstanding: drives accounts receivable. */
  dsoDays: z.number().min(0),
  /** Days payables outstanding: drives accounts payable. */
  dpoDays: z.number().min(0),
  initialCash: z.number().finite(),
});
export type ModelConfig = z.infer<typeof ModelConfigSchema>;

export const BusinessBriefSchema = z.object({
  name: z.string(),
  description: z.string(),
});
export type BusinessBrief = z.infer<typeof BusinessBriefSchema>;

export const RevenueDriverTypeSchema = z.enum(["unit_price_volume", "recurring_mrr", "monthly_direct"]);
export type RevenueDriverType = z.infer<typeof RevenueDriverTypeSchema>;

/** A revenue stream. Which rules are used depends on `type`. */
export const RevenueDriverSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  enabled: z.boolean(),
  type: RevenueDriverTypeSchema,
  /** unit_price_volume: price per unit · recurring_mrr: revenue per customer per month. */
  price: RuleSchema,
  /** unit_price_volume: units per month · recurring_mrr: active customers. */
  volume: RuleSchema,
  /** monthly_direct: revenue per month. */
  amount: RuleSchema,
});
export type RevenueDriver = z.infer<typeof RevenueDriverSchema>;

export const CostCategorySchema = z.enum(["cogs", "opex_rnd", "opex_sm", "opex_ga"]);
export type CostCategory = z.infer<typeof CostCategorySchema>;

export const CostDriverTypeSchema = z.enum(["fixed_monthly", "percent_of_revenue", "per_unit_sold"]);
export type CostDriverType = z.infer<typeof CostDriverTypeSchema>;

export const CostDriverSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  enabled: z.boolean(),
  category: CostCategorySchema,
  type: CostDriverTypeSchema,
  /** fixed_monthly: amount per month · percent_of_revenue: DECIMAL share (0.4 = 40%) ·
   *  per_unit_sold: cost per unit. */
  rule: RuleSchema,
  /** Revenue streams this cost follows (percent / per-unit types). Empty = all streams. */
  linkedStreamIds: z.array(z.string()),
});
export type CostDriver = z.infer<typeof CostDriverSchema>;

export const CapexItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  enabled: z.boolean(),
  purchaseMonth: MonthIndex,
  amount: z.number().min(0),
  usefulLifeMonths: z.number().int().min(1),
});
export type CapexItem = z.infer<typeof CapexItemSchema>;

export const DebtItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  enabled: z.boolean(),
  principal: z.number().min(0),
  /** Annual interest rate as a decimal (0.08 = 8%). */
  annualInterestRate: z.number().min(0),
  startMonth: MonthIndex,
  termMonths: z.number().int().min(1),
});
export type DebtItem = z.infer<typeof DebtItemSchema>;

/* -------------------------------- Scenarios -------------------------------- */

/** Adjustments a scenario applies on top of the base-case rules. All zero = base case. */
export const ScenarioLeversSchema = z.object({
  /** Revenue level change in % (applied to every stream's starting values). */
  revenueLevelPct: z.number().min(-100),
  /** Relative change to all revenue growth rates in % (-30 = growth 30% slower). */
  growthChangePct: z.number().min(-100),
  /** Change to variable costs (% of revenue, per unit) in %. */
  variableCostChangePct: z.number().min(-100),
  /** Change to fixed costs in %. */
  fixedCostChangePct: z.number().min(-100),
  /** Months that revenue streams launching after Month 1 are delayed. */
  launchDelayMonths: z.number().int().min(0).max(24),
  /** Extra days customers take to pay (added to DSO). */
  dsoChangeDays: z.number(),
  /** Change to CapEx spend in %. */
  capexChangePct: z.number().min(-100),
});
export type ScenarioLevers = z.infer<typeof ScenarioLeversSchema>;

export const ScenarioIdSchema = z.enum(["base", "worst", "best"]);
export type ScenarioId = z.infer<typeof ScenarioIdSchema>;

export const ModelStateSchema = z.object({
  business: BusinessBriefSchema,
  config: ModelConfigSchema,
  revenueDrivers: z.array(RevenueDriverSchema),
  costDrivers: z.array(CostDriverSchema),
  capexItems: z.array(CapexItemSchema),
  debtItems: z.array(DebtItemSchema),
  scenarios: z.object({ worst: ScenarioLeversSchema, best: ScenarioLeversSchema }),
});
export type ModelState = z.infer<typeof ModelStateSchema>;

/* ------------------------- Resolved (engine) inputs ------------------------ */

/** Rules evaluated into monthly arrays: what the 3-statement engine consumes. */
export interface ResolvedRevenue {
  id: string;
  name: string;
  enabled: boolean;
  type: RevenueDriverType;
  pricePerUnit: MonthlySeries;
  volume: MonthlySeries;
  monthlyAmount: MonthlySeries;
}

export interface ResolvedCost {
  id: string;
  name: string;
  enabled: boolean;
  category: CostCategory;
  type: CostDriverType;
  monthlyInputs: MonthlySeries;
  linkedStreamIds: string[];
}

export interface ResolvedModel {
  config: ModelConfig;
  months: number;
  revenueDrivers: ResolvedRevenue[];
  costDrivers: ResolvedCost[];
  capexItems: CapexItem[];
  debtItems: DebtItem[];
}

export const horizonMonths = (config: Pick<ModelConfig, "horizonYears">) => config.horizonYears * 12;
