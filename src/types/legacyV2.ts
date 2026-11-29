import { z } from "zod";

/**
 * Schema of saved models from version 2 (rules, single-entity costs with stream links,
 * CapEx items). Read-only: used to migrate old saved models and files to the current schema.
 */

const MAX_MONTHS = 60;
const MonthIndex = z.number().int().min(0).max(MAX_MONTHS - 1);

const GrowthBasisSchema = z.enum(["monthly", "annual_smooth", "annual_step"]);
/** monthly: compounds every month · annual_smooth: yearly rate spread evenly across months ·
 *  annual_step: jumps once every 12 months from the start (rent and salary raises). */

const RulePhaseSchema = z.object({
  /** Month this growth phase takes effect. */
  fromMonth: MonthIndex,
  /** Growth rate in percent (5 = +5%, -2 = -2%). */
  growthPct: z.number().finite().min(-100),
  basis: GrowthBasisSchema,
  /** Optional jump to a new level when the phase starts (e.g. a price change). */
  resetValue: z.number().finite().nullable(),
});

const RuleSchema = z.object({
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

/* ------------------------------ Model inputs ------------------------------- */

const ModelConfigSchema = z.object({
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

const BusinessBriefSchema = z.object({
  name: z.string(),
  description: z.string(),
});

const RevenueDriverTypeSchema = z.enum(["unit_price_volume", "recurring_mrr", "monthly_direct"]);

/** A revenue stream. Which rules are used depends on `type`. */
const RevenueDriverSchema = z.object({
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

const CostCategorySchema = z.enum(["cogs", "opex_rnd", "opex_sm", "opex_ga"]);

const CostDriverTypeSchema = z.enum(["fixed_monthly", "percent_of_revenue", "per_unit_sold"]);

const CostDriverSchema = z.object({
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

const CapexItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  enabled: z.boolean(),
  purchaseMonth: MonthIndex,
  amount: z.number().min(0),
  usefulLifeMonths: z.number().int().min(1),
});

const DebtItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  enabled: z.boolean(),
  principal: z.number().min(0),
  /** Annual interest rate as a decimal (0.08 = 8%). */
  annualInterestRate: z.number().min(0),
  startMonth: MonthIndex,
  termMonths: z.number().int().min(1),
});

/* -------------------------------- Scenarios -------------------------------- */

/** Adjustments a scenario applies on top of the base-case rules. All zero = base case. */
const ScenarioLeversSchema = z.object({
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

const ScenarioIdSchema = z.enum(["base", "worst", "best"]);

export const LegacyV2StateSchema = z.object({
  business: BusinessBriefSchema,
  config: ModelConfigSchema,
  revenueDrivers: z.array(RevenueDriverSchema),
  costDrivers: z.array(CostDriverSchema),
  capexItems: z.array(CapexItemSchema),
  debtItems: z.array(DebtItemSchema),
  scenarios: z.object({ worst: ScenarioLeversSchema, best: ScenarioLeversSchema }),
});
export type LegacyV2State = z.infer<typeof LegacyV2StateSchema>;

