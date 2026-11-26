/**
 * Unit conversion between stored model values and what users type.
 * Percentages are stored as decimals (0.25) and edited as whole percents (25).
 */

export type InputUnit = "currency" | "percent" | "count" | "days" | "months";

export const toDisplayUnit = (value: number, unit: InputUnit) => (unit === "percent" ? value * 100 : value);
export const fromDisplayUnit = (value: number, unit: InputUnit) => (unit === "percent" ? value / 100 : value);

const inputFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const integerFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Text shown in an input for a stored value (no currency symbol; grouping commas). */
export function formatInputValue(value: number, unit: InputUnit): string {
  const v = toDisplayUnit(value, unit);
  return (unit === "months" ? integerFormatter : inputFormatter).format(Object.is(v, -0) ? 0 : v);
}

export const UNIT_SUFFIX: Record<InputUnit, string> = {
  currency: "",
  percent: "%",
  count: "",
  days: "days",
  months: "mo",
};

/** Read-only display of a stored value in its unit (used in summaries). Large amounts drop decimals. */
export function formatUnitValue(value: number, unit: InputUnit, currencySymbolText: string): string {
  const large = unit !== "percent" && Math.abs(value) >= 1_000;
  const text = large ? integerFormatter.format(value) : formatInputValue(value, unit);
  if (unit === "currency") return text.startsWith("-") ? `-${currencySymbolText}${text.slice(1)}` : `${currencySymbolText}${text}`;
  if (unit === "percent") return `${text}%`;
  if (unit === "days" || unit === "months") return `${text} ${UNIT_SUFFIX[unit]}`;
  return text;
}
