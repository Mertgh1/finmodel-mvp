import { MODEL_MONTHS, type MonthlySeries } from "@/types/model";
import { fromFn } from "./series";

/** Pure helpers that generate or edit 36-month *input* series for the UI. */

export const MONTHS_PER_YEAR = 12;
export const MODEL_YEARS = MODEL_MONTHS / MONTHS_PER_YEAR;

/**
 * Compounding ramp: 0 before `fromMonth`, then start × (1 + momGrowthRate)^(m − fromMonth).
 * `momGrowthRate` is a decimal (0.05 = 5% month-over-month).
 */
export function growthCurve(start: number, momGrowthRate: number, fromMonth = 0): MonthlySeries {
  return fromFn((m) => (m < fromMonth ? 0 : start * (1 + momGrowthRate) ** (m - fromMonth)));
}

export const flatSeries = (value: number): MonthlySeries => fromFn(() => value);

/** Copy of `series` with month `month` set to `value`. */
export const setMonth = (series: MonthlySeries, month: number, value: number): MonthlySeries =>
  series.map((v, m) => (m === month ? value : v));

/** Copy of `series` with every month of `year` (0-based) set to `value`. */
export const fillYear = (series: MonthlySeries, year: number, value: number): MonthlySeries =>
  series.map((v, m) => (Math.floor(m / MONTHS_PER_YEAR) === year ? value : v));

/** For each year: the shared monthly value if all 12 months are equal, else null ("varies"). */
export function yearValues(series: MonthlySeries): (number | null)[] {
  return Array.from({ length: MODEL_YEARS }, (_, y) => {
    const slice = series.slice(y * MONTHS_PER_YEAR, (y + 1) * MONTHS_PER_YEAR);
    return slice.every((v) => v === slice[0]) ? slice[0] : null;
  });
}

/** First and last month values, for compact "M1 → M36" summaries. */
export const seriesEndpoints = (series: MonthlySeries) => ({
  first: series[0],
  last: series[series.length - 1],
});

/** A piece of an input curve: from `fromMonth` on, start at `value` and compound by `momGrowthRate`. */
export interface SeriesSegment {
  fromMonth: number;
  value: number;
  /** Decimal month-over-month growth (0.07 = 7%). */
  momGrowthRate: number;
}

/**
 * Expand piecewise growth segments into an exact 36-month series. Months before the first
 * segment are 0; each segment runs until the next one starts. Used to turn compact AI
 * proposals into model inputs deterministically (the LLM never computes the numbers).
 */
export function seriesFromSegments(segments: SeriesSegment[]): MonthlySeries {
  const sorted = [...segments].sort((a, b) => a.fromMonth - b.fromMonth);
  return fromFn((m) => {
    const seg = sorted.findLast((s) => s.fromMonth <= m);
    return seg ? seg.value * (1 + seg.momGrowthRate) ** (m - seg.fromMonth) : 0;
  });
}
