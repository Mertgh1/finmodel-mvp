import type { MonthlySeries } from "@/types/model";

/** Calendar helpers shared by the engine, views and export. */

export const MONTHS_PER_YEAR = 12;

/** Number of model years covered by a series (36 → 3, 60 → 5). */
export const yearsIn = (series: { length: number }): number => Math.ceil(series.length / MONTHS_PER_YEAR);

/** First and last month values, for compact "M1 → M60" summaries. */
export const seriesEndpoints = (series: MonthlySeries) => ({
  first: series[0],
  last: series[series.length - 1],
});
