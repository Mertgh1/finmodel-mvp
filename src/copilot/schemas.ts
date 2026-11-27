import { z } from "zod";
import type { AuditLogEntry } from "@/engine/diffEngine";
import {
  CapexItemSchema,
  GrowthBasisSchema,
  CostCategorySchema,
  CostDriverSchema,
  CostDriverTypeSchema,
  DebtItemSchema,
  RevenueDriverSchema,
  RevenueDriverTypeSchema,
} from "@/types/model";

/* ------------------------------------------------------------------------------------------
 * 1. Compact model summary the client sends with a generate request.
 * ---------------------------------------------------------------------------------------- */

const NamedItem = z.object({ id: z.string().min(1), name: z.string(), enabled: z.boolean() });

export const StateSummarySchema = z.object({
  businessName: z.string(),
  businessDescription: z.string(),
  currency: z.string(),
  startDate: z.string(),
  horizonYears: z.number(),
  corporateTaxRate: z.number(),
  dsoDays: z.number(),
  dpoDays: z.number(),
  revenueDrivers: z.array(NamedItem.extend({ type: RevenueDriverTypeSchema })),
  costDrivers: z.array(NamedItem.extend({ category: CostCategorySchema, type: CostDriverTypeSchema })),
  capexItems: z.array(NamedItem),
  debtItems: z.array(NamedItem),
});
export type StateSummary = z.infer<typeof StateSummarySchema>;

/* ------------------------------------------------------------------------------------------
 * 2. What Claude returns (structured output). Inputs are growth RULES (piecewise segments),
 *    never raw monthly arrays: the engine evaluates them deterministically (no math in the LLM).
 *    No numeric bounds or .int() here: structured outputs don't support them; the domain
 *    schemas validate integers and ranges after expansion.
 * ---------------------------------------------------------------------------------------- */

const Segment = z.object({
  fromMonth: z.number().describe("Whole 0-based model month this segment starts (0 = Month 1)"),
  value: z.number().nullable().describe("Level in that month, in the field's unit; null = continue from the previous segment"),
  growthPct: z.number().describe("Growth in percent from this month on (7 = +7%, 0 = flat)"),
  basis: GrowthBasisSchema.describe(
    "monthly = compounds every month; annual_smooth = yearly rate spread over months; annual_step = one raise each anniversary (rent, salaries, price lists)"),
});
const Curve = z.array(Segment).describe("Growth rule as segments; months before the first segment are 0. Empty = all zero.");
const TargetId = z.string().nullable().describe("id of an existing item to replace, or null to add a new one");

export const AiProposalSchema = z.object({
  revenueDrivers: z.array(z.object({
    targetId: TargetId,
    name: z.string(),
    type: RevenueDriverTypeSchema,
    pricePerUnit: Curve.describe("unit_price_volume: price per unit; recurring_mrr: revenue per customer per month; else []"),
    volume: Curve.describe("unit_price_volume: units per month; recurring_mrr: active customers; else []"),
    monthlyAmount: Curve.describe("monthly_direct: revenue per month; else []"),
  })),
  costDrivers: z.array(z.object({
    targetId: TargetId,
    name: z.string(),
    category: CostCategorySchema,
    type: CostDriverTypeSchema,
    monthlyInputs: Curve.describe(
      "fixed_monthly: currency per month; percent_of_revenue: DECIMAL share (0.5 = 50%); per_unit_sold: currency per unit"),
    linkedTo: z.array(z.string()).describe(
      "For percent_of_revenue / per_unit_sold: ids or exact names of the revenue streams this cost follows; [] = all revenue"),
  })),
  capexItems: z.array(z.object({
    targetId: TargetId,
    name: z.string(),
    purchaseMonth: z.number().describe("Whole 0-based month of purchase (0-35)"),
    amount: z.number(),
    usefulLifeMonths: z.number().describe("Whole number of months"),
  })),
  debtItems: z.array(z.object({
    targetId: TargetId,
    name: z.string(),
    principal: z.number(),
    annualInterestRate: z.number().describe("DECIMAL annual rate (0.08 = 8%)"),
    startMonth: z.number().describe("Whole 0-based month the loan is drawn (0-35)"),
    termMonths: z.number().describe("Whole number of months"),
  })),
  filledGaps: z.array(z.string()).describe("Every assumption you inferred that the user did not state, one short sentence each"),
  followUpQuestions: z.array(z.string()).describe("Up to 5 short questions whose answers would most improve this model"),
  summary: z.string().describe("1-2 sentence overview of the proposed changes"),
});
export type AiProposal = z.infer<typeof AiProposalSchema>;

/* ------------------------------------------------------------------------------------------
 * 3. What the API returns to the client: domain objects with exact 36-month arrays.
 * ---------------------------------------------------------------------------------------- */

export const CopilotProposalSchema = z.object({
  revenueDrivers: z.array(RevenueDriverSchema),
  costDrivers: z.array(CostDriverSchema),
  capexItems: z.array(CapexItemSchema),
  debtItems: z.array(DebtItemSchema),
  filledGaps: z.array(z.string()),
  followUpQuestions: z.array(z.string()).default([]),
  summary: z.string().min(1),
});
export type CopilotProposal = z.infer<typeof CopilotProposalSchema>;

/* ------------------------------------------------------------------------------------------
 * 4. Audit entries sent for narration.
 * ---------------------------------------------------------------------------------------- */

export const AuditLogEntrySchema = z.object({
  id: z.string(),
  timestamp: z.number(),
  actionLabel: z.string().min(1),
  impacts: z.array(z.object({
    metric: z.enum(["totalRevenue", "ebitda", "netIncome", "capex", "endingCash"]),
    metricLabel: z.string(),
    year: z.number().int().min(1).max(5),
    prev: z.number(),
    next: z.number(),
    delta: z.number(),
    formatted: z.string(),
  })),
  changedMetrics: z.array(z.string()),
  note: z.string().optional(),
  filledGaps: z.array(z.string()).optional(),
});
// Compile-time guard: every engine AuditLogEntry is accepted by the schema.
const _entryFits: AuditLogEntry extends z.input<typeof AuditLogEntrySchema> ? true : never = true;
void _entryFits;

export const NarrationSchema = z.object({
  note: z.string().describe("1-2 sentence CFO-style explanation"),
});

/* ------------------------------------------------------------------------------------------
 * 5. Blind-spot review: the model in words + its results → extra business-specific blind spots.
 * ---------------------------------------------------------------------------------------- */

export const ReviewInputSchema = z.object({
  model: StateSummarySchema,
  /** Every rule written out in plain English ("Online sales · units: 900 · +5%/mo"). */
  rules: z.array(z.string().max(300)).max(80),
  /** Headline results, already formatted ("Lowest cash: $44k in Jun '28"). */
  results: z.array(z.string().max(300)).max(30),
  /** Titles of blind spots the built-in checks already raised. */
  alreadyFlagged: z.array(z.string().max(200)).max(40),
});
export type ReviewInput = z.infer<typeof ReviewInputSchema>;

export const AiReviewSchema = z.object({
  blindSpots: z.array(z.object({
    title: z.string().describe("Short headline of the blind spot"),
    detail: z.string().describe("1-2 sentences: what is missing or doubtful, and why it matters for this business"),
    question: z.string().describe("The question the founder should answer to resolve it"),
  })).describe("3-6 blind spots specific to this business, not already flagged"),
});
export type AiReview = z.infer<typeof AiReviewSchema>;

/* ------------------------------------------------------------------------------------------
 * 6. Request / response envelopes for POST /api/copilot.
 * ---------------------------------------------------------------------------------------- */

export const CopilotRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("generate_drivers"),
    prompt: z.string().trim().min(3).max(2_000),
    model: StateSummarySchema,
  }),
  z.object({
    mode: z.literal("narrate_change"),
    entry: AuditLogEntrySchema,
  }),
  z.object({
    mode: z.literal("review_model"),
    review: ReviewInputSchema,
  }),
]);
export type CopilotRequest = z.infer<typeof CopilotRequestSchema>;

export type CopilotErrorCode =
  | "invalid_request"
  | "missing_api_key"
  | "rate_limited"
  | "upstream_error"
  | "refused"
  | "invalid_model_output";

export interface CopilotErrorBody {
  error: string;
  code: CopilotErrorCode;
}
