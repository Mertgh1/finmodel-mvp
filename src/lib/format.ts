/**
 * Display formatting only: no financial math. Locale is pinned to en-US so server
 * and client renders match (no hydration mismatch).
 */

const LOCALE = "en-US";
const cache = new Map<string, Intl.NumberFormat>();

function formatter(key: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE, options);
    cache.set(key, f);
  }
  return f;
}

/** Collapse tiny float noise (and -0) to 0 before display. */
const clean = (value: number, decimals: number) =>
  Math.abs(value) < 0.5 * 10 ** -decimals ? 0 : value;

/** $1,250,000 / ($45,000). Accounting-style parentheses for negatives. */
export function formatCurrency(value: number, currency = "USD", decimals = 0): string {
  const v = clean(value, decimals);
  const f = formatter(`cur-${currency}-${decimals}`, {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return v < 0 ? `(${f.format(-v)})` : f.format(v);
}

const COMPACT_UNITS: [number, string][] = [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]];

/**
 * Compact currency for KPI tiles: $1.25M, ($45.2K). Hand-rolled rather than
 * Intl `notation: "compact"`, whose output differs between Node and browser ICU
 * builds ("$478.40K" vs "$478.4K") and breaks hydration.
 */
export function formatCurrencyCompact(value: number, currency = "USD"): string {
  const v = clean(value, 0);
  const abs = Math.abs(v);
  const unit = COMPACT_UNITS.find(([size]) => abs >= size);
  const body = unit
    ? `${currencySymbol(currency)}${formatter("num-compact", { maximumFractionDigits: 2 }).format(abs / unit[0])}${unit[1]}`
    : formatCurrency(abs, currency);
  return v < 0 ? `(${body})` : body;
}

/** Signed delta for audit impacts: +$12,000 / −$4,500. */
export function formatDelta(value: number, currency = "USD"): string {
  const v = clean(value, 0);
  const body = formatCurrency(Math.abs(v), currency);
  if (v === 0) return body;
  return v > 0 ? `+${body}` : `−${body}`;
}

/** 0.425 → "42.5%". Negative ratios also use parentheses. */
export function formatPercent(ratio: number, decimals = 1): string {
  const v = clean(ratio * 100, decimals);
  const s = formatter(`num-${decimals}`, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(v));
  return v < 0 ? `(${s}%)` : `${s}%`;
}

export function formatNumber(value: number, decimals = 0): string {
  const v = clean(value, decimals);
  const f = formatter(`num-${decimals}`, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return v < 0 ? `(${f.format(-v)})` : f.format(v);
}

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

/** "2027-04" → "Apr '27". */
export function formatMonthLabel(yyyyMm: string): string {
  const [y, m] = yyyyMm.split("-");
  return `${MONTH_NAMES[Number(m) - 1]} '${y.slice(2)}`;
}

/** Parse loosely typed user input: "1,250", "$45k", "12%", "(300)". NaN when unparseable. */
export function parseNumberInput(raw: string): number {
  let s = raw.trim().replace(/[$,%\s€£¥]/g, "");
  let sign = 1;
  if (/^\(.*\)$/.test(s)) {
    sign = -1;
    s = s.slice(1, -1);
  }
  const suffix = s.slice(-1).toLowerCase();
  const mult = suffix === "k" ? 1e3 : suffix === "m" ? 1e6 : 1;
  if (mult !== 1) s = s.slice(0, -1);
  if (s === "" || !/^-?\d*\.?\d*$/.test(s)) return NaN;
  return sign * Number(s) * mult;
}

/** "$" for USD, "€" for EUR, … */
export function currencySymbol(currency: string): string {
  const parts = formatter(`sym-${currency}`, { style: "currency", currency, currencyDisplay: "narrowSymbol" }).formatToParts(0);
  return parts.find((p) => p.type === "currency")?.value ?? currency;
}
