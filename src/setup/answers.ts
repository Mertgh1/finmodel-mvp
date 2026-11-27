import { z } from "zod";
import { CostCategorySchema, HORIZON_YEARS, MAX_MONTHS } from "@/types/model";

/**
 * Answers to the guided setup questionnaire. Deliberately simple (one number per question);
 * buildModelFromAnswers turns them into rules the user can refine later.
 */

const Month = z.number().int().min(0).max(MAX_MONTHS - 1);
const Money = z.number().finite().min(0);

export const SeasonPresetSchema = z.enum(["none", "holiday_peak", "summer_peak", "quiet_summer"]);
export type SeasonPreset = z.infer<typeof SeasonPresetSchema>;

export const StreamAnswerSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, "Give the stream a name"),
  /** units: price × units sold · subscription: customers × monthly fee · monthly: an amount per month. */
  kind: z.enum(["units", "subscription", "monthly"]),
  startMonth: Month,
  /** Units (or customers) in the first month. */
  startVolume: Money,
  /** Price per unit (or monthly fee per customer). */
  price: Money,
  /** Monthly revenue in the first month (kind = monthly). */
  startAmount: Money,
  /** Growth of units / customers / amount, in percent. */
  growthPct: z.number().min(-100),
  growthBasis: z.enum(["monthly", "annual_smooth"]),
  /** Price (or fee) increase each year, in percent. */
  priceRaisePct: z.number().min(-100),
  season: SeasonPresetSchema,
  /** What each sale costs: none, a share of this stream's revenue, or a cost per unit. */
  directCost: z.enum(["none", "percent", "per_unit"]),
  /** Percent of revenue (e.g. 40) or currency per unit. */
  directCostValue: Money,
});
export type StreamAnswer = z.infer<typeof StreamAnswerSchema>;

export const CostAnswerSchema = z.object({
  id: z.string(),
  include: z.boolean(),
  name: z.string().trim().min(1, "Give the cost a name"),
  category: CostCategorySchema,
  /** fixed: amount per month · percent: share of total revenue (in %). */
  kind: z.enum(["fixed", "percent"]),
  amount: Money,
  startMonth: Month,
  /** Yearly raise (rent escalation, salary increases), in percent. */
  raisePct: z.number().min(-100),
});
export type CostAnswer = z.infer<typeof CostAnswerSchema>;

export const CapexAnswerSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1),
  amount: Money,
  month: Month,
  lifeYears: z.number().min(0.25).max(50),
});
export type CapexAnswer = z.infer<typeof CapexAnswerSchema>;

export const LoanAnswerSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1),
  amount: Money,
  ratePct: z.number().min(0).max(100),
  month: Month,
  termYears: z.number().min(0.25).max(30),
});
export type LoanAnswer = z.infer<typeof LoanAnswerSchema>;

export const SetupAnswersSchema = z.object({
  businessName: z.string(),
  description: z.string(),
  startDate: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  horizonYears: z.union([z.literal(3), z.literal(4), z.literal(5)]),
  currency: z.string().length(3),
  initialCash: Money,
  streams: z.array(StreamAnswerSchema),
  costs: z.array(CostAnswerSchema),
  capex: z.array(CapexAnswerSchema),
  loans: z.array(LoanAnswerSchema),
  dsoDays: z.number().min(0).max(365),
  dpoDays: z.number().min(0).max(365),
  taxPct: z.number().min(0).max(100),
});
export type SetupAnswers = z.infer<typeof SetupAnswersSchema>;

export { HORIZON_YEARS };

/* -------------------------------- Defaults -------------------------------- */

let seq = 0;
const id = (p: string) => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export const newStreamAnswer = (): StreamAnswer => ({
  id: id("rev"), name: "", kind: "units", startMonth: 0, startVolume: 100, price: 50, startAmount: 10_000,
  growthPct: 5, growthBasis: "monthly", priceRaisePct: 0, season: "none", directCost: "percent", directCostValue: 40,
});

const cost = (name: string, category: CostAnswer["category"], amount: number, raisePct: number, include = true): CostAnswer => ({
  id: id("cost"), include, name, category, kind: "fixed", amount, startMonth: 0, raisePct,
});

/** Common operating costs every business is asked about. */
export const defaultCostAnswers = (): CostAnswer[] => [
  cost("Salaries & team", "opex_ga", 20_000, 4),
  cost("Rent", "opex_ga", 3_000, 3),
  cost("Marketing", "opex_sm", 2_000, 0),
  cost("Software & tools", "opex_rnd", 500, 0),
  cost("Other overhead", "opex_ga", 1_000, 2),
];

export const newCapexAnswer = (): CapexAnswer => ({ id: id("capex"), name: "Equipment", amount: 20_000, month: 0, lifeYears: 3 });
export const newLoanAnswer = (): LoanAnswer => ({ id: id("debt"), name: "Bank loan", amount: 100_000, ratePct: 8, month: 0, termYears: 3 });

/** Next calendar month as YYYY-MM (the usual first month of a plan). */
export function nextMonth(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export const emptyAnswers = (now = new Date()): SetupAnswers => ({
  businessName: "",
  description: "",
  startDate: nextMonth(now),
  horizonYears: 3,
  currency: "USD",
  initialCash: 100_000,
  streams: [{ ...newStreamAnswer(), name: "Main product" }],
  costs: defaultCostAnswers(),
  capex: [],
  loans: [],
  dsoDays: 30,
  dpoDays: 30,
  taxPct: 25,
});

/** Seasonality presets as multipliers by calendar month (Jan…Dec). */
export const SEASON_PRESETS: Record<SeasonPreset, { label: string; values: number[] | null }> = {
  none: { label: "No seasonality", values: null },
  holiday_peak: { label: "Holiday peak (Nov–Dec)", values: [0.85, 0.85, 0.95, 0.95, 1, 1, 0.95, 0.95, 1, 1.05, 1.2, 1.35] },
  summer_peak: { label: "Summer peak (Jun–Aug)", values: [0.8, 0.8, 0.9, 1, 1.1, 1.25, 1.3, 1.25, 1, 0.9, 0.85, 0.85] },
  quiet_summer: { label: "Quiet summer (Jul–Aug)", values: [1.05, 1.05, 1.05, 1.05, 1, 0.95, 0.75, 0.75, 1.05, 1.1, 1.1, 1.05] },
};
