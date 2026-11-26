import { z } from "zod";

/** Number of monthly periods in the model. */
export const MODEL_MONTHS = 36;

/** A series of exactly 36 finite monthly values (index 0 = first model month). */
export const MonthlySeriesSchema = z.array(z.number().finite()).length(MODEL_MONTHS);
export type MonthlySeries = z.infer<typeof MonthlySeriesSchema>;

/** Zero-based month index within the model horizon (0–35). */
const MonthIndexSchema = z.number().int().min(0).max(MODEL_MONTHS - 1);

const IdSchema = z.string().min(1);
const NameSchema = z.string().min(1);

export const ModelConfigSchema = z.object({
  /** First model month, formatted YYYY-MM. */
  startDate: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM"),
  currency: z.string().length(3).default("USD"),
  /** Corporate tax rate as a decimal (0.21 = 21%). */
  corporateTaxRate: z.number().min(0).max(1),
  /** Days sales outstanding: drives accounts receivable. */
  dsoDays: z.number().min(0),
  /** Days payables outstanding: drives accounts payable. */
  dpoDays: z.number().min(0),
  initialCash: z.number().finite(),
});
export type ModelConfig = z.infer<typeof ModelConfigSchema>;

export const RevenueDriverTypeSchema = z.enum([
  "unit_price_volume",
  "recurring_mrr",
  "monthly_direct",
]);
export type RevenueDriverType = z.infer<typeof RevenueDriverTypeSchema>;

export const RevenueDriverSchema = z.object({
  id: IdSchema,
  name: NameSchema,
  enabled: z.boolean(),
  type: RevenueDriverTypeSchema,
  /** Used by unit_price_volume (price) and recurring_mrr (revenue per customer). */
  pricePerUnit: MonthlySeriesSchema,
  /** Used by unit_price_volume (units sold) and recurring_mrr (active customers). */
  volume: MonthlySeriesSchema,
  /** Used by monthly_direct. */
  monthlyAmount: MonthlySeriesSchema,
});
export type RevenueDriver = z.infer<typeof RevenueDriverSchema>;

export const CostCategorySchema = z.enum(["cogs", "opex_rnd", "opex_sm", "opex_ga"]);
export type CostCategory = z.infer<typeof CostCategorySchema>;

export const CostDriverTypeSchema = z.enum([
  "fixed_monthly",
  "percent_of_revenue",
  "per_unit_sold",
]);
export type CostDriverType = z.infer<typeof CostDriverTypeSchema>;

export const CostDriverSchema = z.object({
  id: IdSchema,
  name: NameSchema,
  enabled: z.boolean(),
  category: CostCategorySchema,
  type: CostDriverTypeSchema,
  /**
   * Interpretation depends on `type`:
   * - fixed_monthly: currency amount per month
   * - percent_of_revenue: decimal share of total revenue (0.4 = 40%)
   * - per_unit_sold: currency cost per unit sold
   */
  monthlyInputs: MonthlySeriesSchema,
});
export type CostDriver = z.infer<typeof CostDriverSchema>;

export const CapexItemSchema = z.object({
  id: IdSchema,
  name: NameSchema,
  enabled: z.boolean(),
  purchaseMonth: MonthIndexSchema,
  amount: z.number().min(0),
  usefulLifeMonths: z.number().int().min(1),
});
export type CapexItem = z.infer<typeof CapexItemSchema>;

export const DebtItemSchema = z.object({
  id: IdSchema,
  name: NameSchema,
  enabled: z.boolean(),
  principal: z.number().min(0),
  /** Annual interest rate as a decimal (0.08 = 8%). */
  annualInterestRate: z.number().min(0),
  startMonth: MonthIndexSchema,
  termMonths: z.number().int().min(1),
});
export type DebtItem = z.infer<typeof DebtItemSchema>;

export const ModelStateSchema = z.object({
  config: ModelConfigSchema,
  revenueDrivers: z.array(RevenueDriverSchema),
  costDrivers: z.array(CostDriverSchema),
  capexItems: z.array(CapexItemSchema),
  debtItems: z.array(DebtItemSchema),
});
export type ModelState = z.infer<typeof ModelStateSchema>;
