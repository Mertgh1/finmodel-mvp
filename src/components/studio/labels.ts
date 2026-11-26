import type { InputUnit } from "@/lib/units";
import type { CostCategory, CostDriverType, RevenueDriver, RevenueDriverType } from "@/types/model";

export const REVENUE_TYPE_LABELS: Record<RevenueDriverType, string> = {
  unit_price_volume: "Price × Volume",
  recurring_mrr: "Recurring (MRR)",
  monthly_direct: "Direct monthly amount",
};

export interface SeriesFieldSpec {
  field: "pricePerUnit" | "volume" | "monthlyAmount";
  label: string;
  unit: InputUnit;
}

export const REVENUE_FIELDS: Record<RevenueDriver["type"], SeriesFieldSpec[]> = {
  unit_price_volume: [
    { field: "pricePerUnit", label: "Price per unit", unit: "currency" },
    { field: "volume", label: "Units sold / month", unit: "count" },
  ],
  recurring_mrr: [
    { field: "pricePerUnit", label: "Revenue per customer / month", unit: "currency" },
    { field: "volume", label: "Active customers", unit: "count" },
  ],
  monthly_direct: [{ field: "monthlyAmount", label: "Monthly revenue", unit: "currency" }],
};

export const COST_CATEGORY_LABELS: Record<CostCategory, string> = {
  cogs: "COGS",
  opex_rnd: "R&D",
  opex_sm: "Sales & Marketing",
  opex_ga: "G&A",
};

export const COST_TYPE_LABELS: Record<CostDriverType, string> = {
  fixed_monthly: "Fixed monthly",
  percent_of_revenue: "% of revenue",
  per_unit_sold: "Per unit sold",
};

export const COST_INPUT: Record<CostDriverType, { label: string; unit: InputUnit; hint?: string }> = {
  fixed_monthly: { label: "Monthly cost", unit: "currency" },
  percent_of_revenue: { label: "Share of total revenue", unit: "percent" },
  per_unit_sold: {
    label: "Cost per unit sold",
    unit: "currency",
    hint: "Units = volume of enabled Price × Volume revenue drivers.",
  },
};
