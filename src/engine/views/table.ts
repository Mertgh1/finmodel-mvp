import { formatMonthLabel } from "@/lib/format";
import type { MonthlySeries } from "@/types/model";
import { endOfYear, ratioByYear, startOfYear, sumByYear } from "../annualSummary";
import { MONTHS_PER_YEAR, yearsIn } from "../inputHelpers";
import type { CalculatedModel } from "../types";

export type Period = "annual" | "monthly";
export type StatementId = "income" | "balance" | "cashflow" | "cashdirect" | "units" | "schedules";
export type RowStyle = "section" | "line" | "subtotal" | "total" | "check";
export type ValueFormat = "currency" | "percent";

export interface StatementRow {
  /** Stable line-item key, e.g. "is.totalRevenue" or "is.revenue.rev-online". */
  key: string;
  label: string;
  /** One value per column (empty for section headers). */
  values: number[];
  style: RowStyle;
  format: ValueFormat;
  indent: 0 | 1 | 2;
  /** Disabled driver: render dimmed. */
  muted: boolean;
}

export interface StatementColumn {
  key: string;
  label: string;
  sublabel: string;
}

export interface StatementTable {
  id: StatementId;
  title: string;
  columns: StatementColumn[];
  rows: StatementRow[];
}

interface RowOptions {
  style?: RowStyle;
  indent?: 0 | 1 | 2;
  muted?: boolean;
}

/**
 * Row factory bound to a period. Each helper encodes how a line rolls up annually:
 * flows are summed, balances take the closing month, openings take the first month,
 * and ratios are recomputed from annual totals (never averaged).
 */
export function rowBuilder(period: Period) {
  const monthly = period === "monthly";
  const make = (
    key: string,
    label: string,
    values: number[],
    format: ValueFormat,
    o: RowOptions = {},
  ): StatementRow => ({
    key,
    label,
    values,
    format,
    style: o.style ?? "line",
    indent: o.indent ?? 0,
    muted: o.muted ?? false,
  });

  return {
    section: (key: string, label: string): StatementRow =>
      make(key, label, [], "currency", { style: "section" }),
    flow: (key: string, label: string, s: MonthlySeries, o?: RowOptions) =>
      make(key, label, monthly ? [...s] : sumByYear(s), "currency", o),
    balance: (key: string, label: string, s: MonthlySeries, o?: RowOptions) =>
      make(key, label, monthly ? [...s] : endOfYear(s), "currency", o),
    opening: (key: string, label: string, s: MonthlySeries, o?: RowOptions) =>
      make(key, label, monthly ? [...s] : startOfYear(s), "currency", o),
    ratio: (
      key: string,
      label: string,
      monthlyRatio: MonthlySeries,
      num: MonthlySeries,
      den: MonthlySeries,
      o?: RowOptions,
    ) => make(key, label, monthly ? [...monthlyRatio] : ratioByYear(num, den), "percent", o),
  };
}

export type RowBuilder = ReturnType<typeof rowBuilder>;

const shortMonth = formatMonthLabel;

export function buildColumns(calc: CalculatedModel, period: Period): StatementColumn[] {
  if (period === "monthly") {
    return calc.months.map((ym, m) => ({ key: `m${m}`, label: `M${m + 1}`, sublabel: shortMonth(ym) }));
  }
  return Array.from({ length: yearsIn(calc.months) }, (_, y) => ({
    key: `y${y}`,
    label: `Year ${y + 1}`,
    sublabel: `${shortMonth(calc.months[y * MONTHS_PER_YEAR])} – ${shortMonth(
      calc.months[(y + 1) * MONTHS_PER_YEAR - 1],
    )}`,
  }));
}
