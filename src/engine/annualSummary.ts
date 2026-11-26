import type { MonthlySeries } from "@/types/model";
import { MODEL_YEARS, MONTHS_PER_YEAR } from "./inputHelpers";

/** Year-level rollups. Flows are summed; balances take the year's last month. */

export type YearTriple = [number, number, number];

const years = (fn: (y: number) => number): YearTriple =>
  Array.from({ length: MODEL_YEARS }, (_, y) => fn(y)) as YearTriple;

const yearSlice = (series: MonthlySeries, y: number) =>
  series.slice(y * MONTHS_PER_YEAR, (y + 1) * MONTHS_PER_YEAR);

/** Total of each year (income statement / cash flow lines). */
export const sumByYear = (series: MonthlySeries): YearTriple =>
  years((y) => yearSlice(series, y).reduce((a, v) => a + v, 0));

/** Closing balance of each year (balance sheet lines). */
export const endOfYear = (series: MonthlySeries): YearTriple =>
  years((y) => series[(y + 1) * MONTHS_PER_YEAR - 1]);

/** Opening balance of each year (e.g. beginning cash). */
export const startOfYear = (series: MonthlySeries): YearTriple =>
  years((y) => series[y * MONTHS_PER_YEAR]);

/** Annual ratio of two flows (e.g. gross margin = Σ gross profit / Σ revenue); 0 if Σ den = 0. */
export function ratioByYear(num: MonthlySeries, den: MonthlySeries): YearTriple {
  const n = sumByYear(num);
  const d = sumByYear(den);
  return years((y) => (d[y] === 0 ? 0 : n[y] / d[y]));
}

export const total = (series: MonthlySeries): number => series.reduce((a, v) => a + v, 0);

export const maxAbs = (series: MonthlySeries): number =>
  series.reduce((a, v) => Math.max(a, Math.abs(v)), 0);

/** Σ|v| over all months (e.g. total balance-check error; 0 when balanced). */
export const sumAbs = (series: MonthlySeries): number => series.reduce((a, v) => a + Math.abs(v), 0);
