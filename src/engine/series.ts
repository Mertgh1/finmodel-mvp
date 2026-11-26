import { MODEL_MONTHS, type MonthlySeries } from "@/types/model";

/** Pure helpers for element-wise math on 36-month series. */

export const zeros = (): MonthlySeries => Array<number>(MODEL_MONTHS).fill(0);

export const fromFn = (fn: (month: number) => number): MonthlySeries =>
  Array.from({ length: MODEL_MONTHS }, (_, m) => fn(m));

export const add = (...series: MonthlySeries[]): MonthlySeries =>
  fromFn((m) => series.reduce((acc, s) => acc + s[m], 0));

export const sub = (a: MonthlySeries, b: MonthlySeries): MonthlySeries =>
  fromFn((m) => a[m] - b[m]);

export const mul = (a: MonthlySeries, b: MonthlySeries): MonthlySeries =>
  fromFn((m) => a[m] * b[m]);

export const scale = (a: MonthlySeries, factor: number): MonthlySeries =>
  fromFn((m) => a[m] * factor);

/** Sign flip that never yields -0 (0 - 0 === +0, whereas 0 * -1 === -0). */
export const negate = (a: MonthlySeries): MonthlySeries => fromFn((m) => 0 - a[m]);

/** Sum of an array of series; zeros when empty. */
export const sumAll = (series: MonthlySeries[]): MonthlySeries =>
  series.length === 0 ? zeros() : add(...series);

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
  fromFn((m) => (den[m] === 0 ? 0 : num[m] / den[m]));
