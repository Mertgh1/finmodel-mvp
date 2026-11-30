import { z } from "zod";
import {
  CostCategorySchema, DepreciationMethodSchema, DirectCostKindSchema, HORIZON_YEARS, MAX_MONTHS, OfferingSchema, RampShapeSchema, SeasonSchema,
} from "@/types/model";

/**
 * Answers to the guided setup questionnaire. Deliberately simple (one number per question);
 * buildModelFromAnswers turns them into rules the user can refine later.
 */

const Month = z.number().int().min(0).max(MAX_MONTHS - 1);
const Money = z.number().finite().min(0);

export const UnitAnswerSchema = z.object({ id: z.string(), name: z.string().trim().min(1, "Name each business unit") });
export type UnitAnswer = z.infer<typeof UnitAnswerSchema>;

export const DirectCostAnswerSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, "Name each direct cost"),
  kind: DirectCostKindSchema,
  /** per_unit: amount · percent_of_revenue: percent (e.g. 10) · labor: hourly rate · fixed_monthly: amount per month. */
  value: Money,
  /** labor only: minutes per unit / session. */
  minutes: z.number().min(0),
  /** Yearly increase in percent (e.g. supplier price rises, wage increases). */
  raisePct: z.number().min(-100),
});
export type DirectCostAnswer = z.infer<typeof DirectCostAnswerSchema>;

export const OpeningAnswerSchema = z.object({ unitId: z.string(), openMonth: Month, scalePct: z.number().min(0).max(1000) });
export type OpeningAnswer = z.infer<typeof OpeningAnswerSchema>;

export const StreamAnswerSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, "Give the revenue driver a name"),
  offering: OfferingSchema,
  /** units: price × units/sessions · subscription: customers × monthly fee · monthly: an amount per month. */
  kind: z.enum(["units", "subscription", "monthly"]),
  /** Units that sell it, each with its opening month and size (100 = reference). */
  openings: z.array(OpeningAnswerSchema).min(1, "Choose at least one business unit"),
  /** Monthly level per unit once mature: units, customers, or revenue (monthly kind). */
  mature: Money,
  startPct: z.number().min(0).max(100),
  monthsToMature: z.number().int().min(0).max(60),
  shape: RampShapeSchema,
  matureGrowthPct: z.number().min(-100).max(1000),
  season: SeasonSchema.nullable(),
  price: Money,
  priceRaisePct: z.number().min(-100),
  directCosts: z.array(DirectCostAnswerSchema),
});
export type StreamAnswer = z.infer<typeof StreamAnswerSchema>;

export const CostAnswerSchema = z.object({
  id: z.string(),
  include: z.boolean(),
  name: z.string().trim().min(1, "Give the cost a name"),
  unitId: z.string(),
  category: CostCategorySchema,
  /** fixed: amount per month · percent: share of the unit's revenue (in %). */
  kind: z.enum(["fixed", "percent"]),
  amount: Money,
  startMonth: Month,
  /** Yearly raise (rent escalation), in percent. */
  raisePct: z.number().min(-100),
});
export type CostAnswer = z.infer<typeof CostAnswerSchema>;

export const RoleAnswerSchema = z.object({
  id: z.string(),
  title: z.string().trim().min(1, "Name each role"),
  unitId: z.string(),
  category: CostCategorySchema,
  headcount: z.number().int().min(0),
  startMonth: Month,
  /** Optional hiring step: grow to `laterHeadcount` people from `laterMonth`. */
  laterHeadcount: z.number().int().min(0).nullable(),
  laterMonth: Month,
  monthlySalary: Money,
  raisePct: z.number().min(-100),
  employerPct: z.number().min(0),
});
export type RoleAnswer = z.infer<typeof RoleAnswerSchema>;

export const AssetAnswerSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1),
  unitId: z.string(),
  category: z.string(),
  cost: Money,
  month: Month,
  lifeYears: z.number().min(0.25).max(50),
  method: DepreciationMethodSchema,
  ratePct: z.number().min(0).max(100),
  salvage: Money,
});
export type AssetAnswer = z.infer<typeof AssetAnswerSchema>;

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
  /** Operating units (the central HQ unit is added automatically). */
  units: z.array(UnitAnswerSchema).min(1),
  streams: z.array(StreamAnswerSchema),
  costs: z.array(CostAnswerSchema),
  roles: z.array(RoleAnswerSchema),
  assets: z.array(AssetAnswerSchema),
  loans: z.array(LoanAnswerSchema),
  dsoDays: z.number().min(0).max(365),
  dpoDays: z.number().min(0).max(365),
  taxPct: z.number().min(0).max(100),
  minCashBuffer: Money,
});
export type SetupAnswers = z.infer<typeof SetupAnswersSchema>;

export { HORIZON_YEARS };

/** The central (HQ / shared costs) unit every model gets. */
export const CENTRAL_UNIT = { id: "bu-central", name: "Central / HQ" } as const;
