import type { MonthlySeries, Ramp, RampShape, Season } from "@/types/model";

/**
 * Ramp-up of a fresh opening to mature performance, then mature growth, plus on/off seasons.
 * Pure helpers shared by the engine (and mirrored by the Excel formulas).
 */

const SHAPES: Record<RampShape, (x: number) => number> = {
  fast_then_slow: (x) => 1 - (1 - x) * (1 - x), // quick early gains that level off
  s_curve: (x) => x * x * (3 - 2 * x), // slow start, fast middle, slow finish
  linear: (x) => x,
};

/** Share of mature level reached `age` months after opening (0 before opening). */
export function rampLevel(ramp: Pick<Ramp, "startPct" | "monthsToMature" | "shape">, age: number): number {
  if (age < 0) return 0;
  const start = ramp.startPct / 100;
  if (ramp.monthsToMature === 0 || age >= ramp.monthsToMature) return 1;
  return start + (1 - start) * SHAPES[ramp.shape](age / ramp.monthsToMature);
}

/** Growth multiplier once mature: (1 + g)^(years since maturity). */
export function matureGrowth(ramp: Pick<Ramp, "monthsToMature" | "matureGrowthPct">, age: number): number {
  const past = age - ramp.monthsToMature;
  return past > 0 ? (1 + ramp.matureGrowthPct / 100) ** (past / 12) : 1;
}

/** Multiplier for each calendar month (Jan … Dec). */
export function seasonMultipliers(season: Season | null): number[] {
  const out = new Array<number>(12).fill(1);
  if (!season) return out;
  for (const m of season.onMonths) out[m] = 1 + season.onPct / 100;
  for (const m of season.offMonths) out[m] = 1 - season.offPct / 100;
  return out;
}

/** Monthly quantity of one opening: mature level × size × ramp × mature growth × season. */
export function rampQuantity(
  ramp: Ramp, season: Season | null, openMonth: number, scalePct: number, months: number, firstCalendarMonth: number,
): MonthlySeries {
  const mult = seasonMultipliers(season);
  return Array.from({ length: months }, (_, m) => {
    const age = m - openMonth;
    if (age < 0) return 0;
    return ramp.matureValue * (scalePct / 100) * rampLevel(ramp, age) * matureGrowth(ramp, age) * mult[(firstCalendarMonth + m) % 12];
  });
}

/** Reasonable starting points for a new opening. */
export const RAMP_PRESETS: { id: string; label: string; ramp: Omit<Ramp, "matureValue">; hint: string }[] = [
  { id: "retail", label: "Shop or restaurant", hint: "Opens at about 40%, mature in a year", ramp: { startPct: 40, monthsToMature: 12, shape: "fast_then_slow", matureGrowthPct: 4 } },
  { id: "clinic", label: "Clinic or service", hint: "Builds a client base over ~18 months", ramp: { startPct: 25, monthsToMature: 18, shape: "fast_then_slow", matureGrowthPct: 5 } },
  { id: "online", label: "Online / e-commerce", hint: "Slow start, then takes off", ramp: { startPct: 10, monthsToMature: 24, shape: "s_curve", matureGrowthPct: 15 } },
  { id: "subscription", label: "Subscription / membership", hint: "Customers accumulate steadily", ramp: { startPct: 5, monthsToMature: 24, shape: "linear", matureGrowthPct: 6 } },
  { id: "mature", label: "Already mature", hint: "No ramp-up: full level from the start", ramp: { startPct: 100, monthsToMature: 0, shape: "linear", matureGrowthPct: 3 } },
];
