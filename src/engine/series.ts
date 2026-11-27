import type { MonthlySeries } from "@/types/model";

/** Pure helpers for element-wise math on monthly series of any length (36, 48 or 60). */

export const zeros = (months: number): MonthlySeries => Array<number>(months).fill(0);

export const fromFn = (months: number, fn: (month: number) => number): MonthlySeries =>
  Array.from({ length: months }, (_, m) => fn(m));

/** Element-wise sum; all inputs must share a length (the first decides it). */
export const add = (...series: MonthlySeries[]): MonthlySeries =>
  series[0].map((_, m) => series.reduce((acc, s) => acc + s[m], 0));

export const sub = (a: MonthlySeries, b: MonthlySeries): MonthlySeries => a.map((v, m) => v - b[m]);

export const mul = (a: MonthlySeries, b: MonthlySeries): MonthlySeries => a.map((v, m) => v * b[m]);

export const scale = (a: MonthlySeries, factor: number): MonthlySeries => a.map((v) => v * factor);

/** Sign flip that never yields -0 (0 - 0 === +0, whereas 0 * -1 === -0). */
export const negate = (a: MonthlySeries): MonthlySeries => a.map((v) => 0 - v);

/** Sum of a list of series; zeros of `months` length when the list is empty. */
export const sumAll = (series: MonthlySeries[], months: number): MonthlySeries =>
  series.length === 0 ? zeros(months) : add(...series);

/** Running total: out[m] = opening + a[0] + … + a[m]. */
export const cumulative = (a: MonthlySeries, opening = 0): MonthlySeries => {
  let running = opening;
  return a.map((v) => (running += v));
};

/** Month-over-month change: out[m] = a[m] - a[m-1], with a[-1] = opening. */
export const change = (a: MonthlySeries, opening = 0): MonthlySeries =>
  a.map((v, m) => v - (m === 0 ? opening : a[m - 1]));

/** Safe ratio: 0 where the denominator is 0. */
export const ratio = (num: MonthlySeries, den: MonthlySeries): MonthlySeries =>
  num.map((v, m) => (den[m] === 0 ? 0 : v / den[m]));
