import type { CostCategory, DirectCostKind, RevenueDriverType } from "@/types/model";
import type { NumberFormat } from "./styles";

/** Export-side labels (kept separate from UI labels so the export has no React dependency). */

interface RevenueField {
  rule: "price" | "volume" | "amount";
  label: string;
  unit: string;
  fmt: NumberFormat;
}

export const REVENUE_FIELD_LABELS: Record<RevenueDriverType, { typeLabel: string; fields: RevenueField[] }> = {
  unit_price_volume: {
    typeLabel: "Price × volume",
    fields: [
      { rule: "price", label: "Price per unit", unit: "$ / unit", fmt: "currency2" },
      { rule: "volume", label: "Units / sessions", unit: "units / month", fmt: "number" },
    ],
  },
  recurring_mrr: {
    typeLabel: "Recurring (MRR)",
    fields: [
      { rule: "price", label: "Fee per customer", unit: "$ / customer / month", fmt: "currency2" },
      { rule: "volume", label: "Active customers", unit: "customers", fmt: "number" },
    ],
  },
  monthly_direct: {
    typeLabel: "Monthly amount",
    fields: [{ rule: "amount", label: "Monthly revenue", unit: "$ / month", fmt: "currency" }],
  },
};

export const DIRECT_COST_LABELS: Record<DirectCostKind, { label: string; unit: string; fmt: NumberFormat }> = {
  per_unit: { label: "Cost per unit", unit: "$ / unit", fmt: "currency2" },
  percent_of_revenue: { label: "% of revenue", unit: "% of revenue", fmt: "percent" },
  labor: { label: "Labour", unit: "$ / hour", fmt: "currency2" },
  fixed_monthly: { label: "Fixed per month", unit: "$ / month", fmt: "currency" },
};

export const CATEGORY_LABELS: Record<CostCategory, string> = {
  cogs: "Cost of sales",
  opex_rnd: "R&D",
  opex_sm: "Sales & marketing",
  opex_ga: "G&A",
};

export const CATEGORIES: CostCategory[] = ["cogs", "opex_rnd", "opex_sm", "opex_ga"];

/** Dropdown values used by live formulas on the Inputs sheet. */
export const BASIS_OPTIONS = { monthly: "Monthly", annual_smooth: "Annual (smooth)", annual_step: "Annual (step)" } as const;
export const METHOD_OPTIONS = { straight_line: "Straight-line", declining_balance: "Declining balance" } as const;
export const ALLOCATION_OPTIONS = { revenue_share: "Revenue share", none: "None" } as const;
