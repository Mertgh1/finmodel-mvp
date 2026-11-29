import { z } from "zod";

/**
 * Rules: "from Month 4: $20k, +5%/month, +4% each year…". Every input that changes over time
 * is a rule; the engine evaluates rules into monthly series (engine/rules.ts).
 */

/** Longest supported horizon in months (5 years). */
export const MAX_MONTHS = 60;

/** A series of monthly values (index 0 = first model month). Length = horizon in months. */
export type MonthlySeries = number[];

/** Zero-based month index (0 = Month 1). */
export const MonthIndex = z.number().int().min(0).max(MAX_MONTHS - 1);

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
