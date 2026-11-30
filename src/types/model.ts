import { z } from "zod";
import { MonthIndex, RuleSchema } from "./rules";

export * from "./rules";
export * from "./resolved";

/**
 * Model inputs (schema v4). Revenue drivers carry their own direct costs and can be sold in
 * several business units, each opening in its own month and ramping up to maturity; costs,
 * payroll and assets belong to business units (cost centers); values over time are rules.
 */

export const MODEL_VERSION = 4;
export const HORIZON_YEARS = [3, 4, 5] as const;
export type HorizonYears = (typeof HORIZON_YEARS)[number];
const Id = z.string().min(1);
const Name = z.string().min(1);

export const ModelConfigSchema = z.object({
  /** First model month, formatted YYYY-MM. */
  startDate: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM"),
  currency: z.string().length(3).default("USD"),
  horizonYears: z.union([z.literal(3), z.literal(4), z.literal(5)]),
  /** Corporate tax rate as a decimal (0.21 = 21%). */
  corporateTaxRate: z.number().min(0).max(1),
  /** Days sales outstanding: drives accounts receivable. */
  dsoDays: z.number().min(0),
  /** Days payables outstanding: drives accounts payable on purchases (direct costs). */
  dpoDays: z.number().min(0),
  initialCash: z.number().finite(),
  /** Cash level the business should never go below (alerts in the cash monitor). */
  minCashBuffer: z.number().min(0),
  /** Whether central costs are spread over business units in their P&L. */
  allocation: z.enum(["none", "revenue_share"]),
});
export type ModelConfig = z.infer<typeof ModelConfigSchema>;

export const BusinessBriefSchema = z.object({ name: z.string(), description: z.string() });
export type BusinessBrief = z.infer<typeof BusinessBriefSchema>;

/** A business unit / cost center. Exactly one is central (HQ / shared costs). */
export const BusinessUnitSchema = z.object({ id: Id, name: Name, central: z.boolean() });
export type BusinessUnit = z.infer<typeof BusinessUnitSchema>;

/* -------------------------------- Revenue -------------------------------- */

export const RevenueDriverTypeSchema = z.enum(["unit_price_volume", "recurring_mrr", "monthly_direct"]);
export type RevenueDriverType = z.infer<typeof RevenueDriverTypeSchema>;

export const OfferingSchema = z.enum(["product", "service"]);
export type Offering = z.infer<typeof OfferingSchema>;

export const DirectCostKindSchema = z.enum(["per_unit", "percent_of_revenue", "labor", "fixed_monthly"]);
/** per_unit: amount per unit/session (product cost, handling, consumables) · percent_of_revenue:
 *  decimal share (commission, card fees) · labor: minutes per unit × hourly rate (technician
 *  time) · fixed_monthly: amount per month (device maintenance, licences for this driver). */
export type DirectCostKind = z.infer<typeof DirectCostKindSchema>;

export const DirectCostSchema = z.object({
  id: Id,
  name: Name,
  kind: DirectCostKindSchema,
  /** per_unit: amount · percent_of_revenue: decimal · labor: hourly rate · fixed_monthly: amount. */
  rule: RuleSchema,
  /** labor only: minutes of staff time per unit sold / session delivered. */
  minutesPerUnit: z.number().min(0),
});
export type DirectCost = z.infer<typeof DirectCostSchema>;

/** Where a driver is sold: a business unit, the month it opens there, and its size vs 100%. */
export const DeploymentSchema = z.object({
  unitId: Id,
  openMonth: MonthIndex,
  /** Size relative to the driver's reference volume (100 = the same, 80 = 80%). */
  scalePct: z.number().min(0).max(1000),
});
export type Deployment = z.infer<typeof DeploymentSchema>;

export const RampShapeSchema = z.enum(["fast_then_slow", "s_curve", "linear"]);
export type RampShape = z.infer<typeof RampShapeSchema>;

/**
 * Fresh start → maturity: a new opening sells startPct% of the mature level, reaches 100% after
 * monthsToMature months along the chosen curve, then grows matureGrowthPct per year.
 */
export const RampSchema = z.object({
  /** Mature monthly level per unit at 100% size: units, sessions, customers or revenue. */
  matureValue: z.number().min(0),
  startPct: z.number().min(0).max(100),
  monthsToMature: z.number().int().min(0).max(60),
  shape: RampShapeSchema,
  /** Growth per year once mature (5 = +5%/yr, smoothed monthly). */
  matureGrowthPct: z.number().min(-100).max(1000),
});
export type Ramp = z.infer<typeof RampSchema>;

/** On-season months sell onPct% more, off-season months offPct% less (months 0 = Jan … 11 = Dec). */
export const SeasonSchema = z.object({
  onMonths: z.array(z.number().int().min(0).max(11)),
  offMonths: z.array(z.number().int().min(0).max(11)),
  onPct: z.number().min(0).max(500),
  offPct: z.number().min(0).max(100),
});
export type Season = z.infer<typeof SeasonSchema>;

export const RevenueDriverSchema = z.object({
  id: Id,
  name: Name,
  enabled: z.boolean(),
  /** Units that sell this driver (first = the reference unit). */
  deployments: z.array(DeploymentSchema).min(1),
  /** ramp: openings ramp to a mature level · rule: the custom volume/amount rule (calendar months). */
  growthMode: z.enum(["ramp", "rule"]),
  ramp: RampSchema,
  /** Ramp mode seasonality (rule mode uses the rule's own seasonality). */
  season: SeasonSchema.nullable(),
  offering: OfferingSchema,
  type: RevenueDriverTypeSchema,
  /** unit_price_volume: price per unit/session · recurring_mrr: fee per customer per month. */
  price: RuleSchema,
  /** unit_price_volume: units/sessions per month · recurring_mrr: active customers. */
  volume: RuleSchema,
  /** monthly_direct: revenue per month. */
  amount: RuleSchema,
  directCosts: z.array(DirectCostSchema),
}).refine((d) => new Set(d.deployments.map((x) => x.unitId)).size === d.deployments.length,
  { message: "A driver can be sold only once in each business unit", path: ["deployments"] });
export type RevenueDriver = z.infer<typeof RevenueDriverSchema>;

/* --------------------------- Costs, payroll, assets --------------------------- */

export const CostCategorySchema = z.enum(["cogs", "opex_rnd", "opex_sm", "opex_ga"]);
export type CostCategory = z.infer<typeof CostCategorySchema>;

export const CostDriverTypeSchema = z.enum(["fixed_monthly", "percent_of_revenue"]);
export type CostDriverType = z.infer<typeof CostDriverTypeSchema>;

/** A general (indirect) cost in a cost center: rent, marketing, software, utilities… */
export const CostDriverSchema = z.object({
  id: Id,
  name: Name,
  enabled: z.boolean(),
  unitId: Id,
  category: CostCategorySchema,
  type: CostDriverTypeSchema,
  /** fixed_monthly: amount per month · percent_of_revenue: decimal share. */
  rule: RuleSchema,
  /** percent_of_revenue: share of its own unit's revenue, or of the whole company's. */
  revenueScope: z.enum(["unit", "company"]),
});
export type CostDriver = z.infer<typeof CostDriverSchema>;

/** A payroll line: a role with a headcount plan. */
export const PayrollRoleSchema = z.object({
  id: Id,
  title: Name,
  enabled: z.boolean(),
  unitId: Id,
  category: CostCategorySchema,
  /** People in this role each month (use phases with new levels for hiring steps). */
  headcount: RuleSchema,
  /** Gross monthly salary per person at the plan start. */
  monthlySalary: z.number().min(0),
  /** Raise each plan anniversary, in percent. */
  annualRaisePct: z.number().min(-100),
  /** Employer social charges and benefits on top of salary, in percent. */
  employerCostPct: z.number().min(0),
});
export type PayrollRole = z.infer<typeof PayrollRoleSchema>;

export const DepreciationMethodSchema = z.enum(["straight_line", "declining_balance"]);
export type DepreciationMethod = z.infer<typeof DepreciationMethodSchema>;

/** An entry in the asset register (CapEx). */
export const AssetSchema = z.object({
  id: Id,
  name: Name,
  enabled: z.boolean(),
  unitId: Id,
  category: z.string(),
  purchaseMonth: MonthIndex,
  cost: z.number().min(0),
  usefulLifeMonths: z.number().int().min(1),
  method: DepreciationMethodSchema,
  /** declining_balance: annual rate in percent of remaining book value (e.g. 40). */
  decliningRatePct: z.number().min(0).max(100),
  /** Value left at the end of its life. */
  salvageValue: z.number().min(0),
});
export type Asset = z.infer<typeof AssetSchema>;

export const DebtItemSchema = z.object({
  id: Id,
  name: Name,
  enabled: z.boolean(),
  principal: z.number().min(0),
  /** Annual interest rate as a decimal (0.08 = 8%). */
  annualInterestRate: z.number().min(0),
  startMonth: MonthIndex,
  termMonths: z.number().int().min(1),
});
export type DebtItem = z.infer<typeof DebtItemSchema>;

/* ------------------------------ Scenarios & cash ------------------------------ */

export const ScenarioLeversSchema = z.object({
  revenueLevelPct: z.number().min(-100),
  growthChangePct: z.number().min(-100),
  variableCostChangePct: z.number().min(-100),
  /** Fixed costs and payroll. */
  fixedCostChangePct: z.number().min(-100),
  launchDelayMonths: z.number().int().min(0).max(24),
  dsoChangeDays: z.number(),
  capexChangePct: z.number().min(-100),
});
export type ScenarioLevers = z.infer<typeof ScenarioLeversSchema>;

export const ScenarioIdSchema = z.enum(["base", "worst", "best"]);
export type ScenarioId = z.infer<typeof ScenarioIdSchema>;

/** Lines of the direct-method cash flow, used for both plan and actuals. */
export const CashLineSchema = z.enum([
  "receipts", "otherInflows", "directCosts", "payroll", "operatingExpenses", "interest", "tax", "capex",
  "loanDrawdowns", "loanRepayments",
]);
export type CashLine = z.infer<typeof CashLineSchema>;

/** What actually happened in one month (amounts as positive numbers). */
export const CashActualSchema = z.object({
  month: MonthIndex,
  values: z.partialRecord(CashLineSchema, z.number().finite()),
  /** Bank balance at month end, if known (overrides the computed closing cash). */
  closingCash: z.number().finite().nullable(),
});
export type CashActual = z.infer<typeof CashActualSchema>;

export const ModelStateSchema = z.object({
  version: z.literal(MODEL_VERSION),
  business: BusinessBriefSchema,
  config: ModelConfigSchema,
  businessUnits: z.array(BusinessUnitSchema).min(1),
  revenueDrivers: z.array(RevenueDriverSchema),
  costDrivers: z.array(CostDriverSchema),
  payroll: z.array(PayrollRoleSchema),
  assets: z.array(AssetSchema),
  debtItems: z.array(DebtItemSchema),
  scenarios: z.object({ worst: ScenarioLeversSchema, best: ScenarioLeversSchema }),
  cashActuals: z.array(CashActualSchema),
});
export type ModelState = z.infer<typeof ModelStateSchema>;

export const horizonMonths = (config: Pick<ModelConfig, "horizonYears">) => config.horizonYears * 12;
