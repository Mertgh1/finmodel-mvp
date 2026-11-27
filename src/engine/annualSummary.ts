import type { MonthlySeries } from "@/types/model";
import { MONTHS_PER_YEAR, yearsIn } from "./inputHelpers";

/** Year-level rollups (one value per model year: 3, 4 or 5). Flows are summed; balances take the year's last month. */

export type YearValues = number[];

const years = (series: MonthlySeries, fn: (y: number) => number): YearValues =>
  Array.from({ length: yearsIn(series) }, (_, y) => fn(y));

const yearSlice = (series: MonthlySeries, y: number) =>
  series.slice(y * MONTHS_PER_YEAR, (y + 1) * MONTHS_PER_YEAR);

/** Total of each year (income statement / cash flow lines). */
export const sumByYear = (series: MonthlySeries): YearValues =>
  years(series, (y) => yearSlice(series, y).reduce((a, v) => a + v, 0));

/** Closing balance of each year (balance sheet lines). */
export const endOfYear = (series: MonthlySeries): YearValues =>
  years(series, (y) => series[Math.min((y + 1) * MONTHS_PER_YEAR, series.length) - 1]);

/** Opening balance of each year (e.g. beginning cash). */
export const startOfYear = (series: MonthlySeries): YearValues => years(series, (y) => series[y * MONTHS_PER_YEAR]);

/** Annual ratio of two flows (e.g. gross margin = Σ gross profit / Σ revenue); 0 if Σ den = 0. */
export function ratioByYear(num: MonthlySeries, den: MonthlySeries): YearValues {
  const n = sumByYear(num);
  const d = sumByYear(den);
  return n.map((v, y) => (d[y] === 0 ? 0 : v / d[y]));
}

export const total = (series: MonthlySeries): number => series.reduce((a, v) => a + v, 0);

export const maxAbs = (series: MonthlySeries): number => series.reduce((a, v) => Math.max(a, Math.abs(v)), 0);

/** Σ|v| over all months (e.g. total balance-check error; 0 when balanced). */
export const sumAbs = (series: MonthlySeries): number => series.reduce((a, v) => a + Math.abs(v), 0);
