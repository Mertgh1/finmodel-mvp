import type { InputUnit } from "@/lib/units";
import type {
  CostCategory, CostDriverType, DepreciationMethod, DirectCostKind, Offering, RevenueDriver, RevenueDriverType,
} from "@/types/model";

export const REVENUE_TYPE_LABELS: Record<RevenueDriverType, string> = {
  unit_price_volume: "Price × volume",
  recurring_mrr: "Subscription (monthly fee)",
  monthly_direct: "Monthly amount",
};

export const OFFERING_LABELS: Record<Offering, string> = { product: "Product", service: "Service" };

export interface SeriesFieldSpec {
  /** Rule on the revenue driver. */
  field: "price" | "volume" | "amount";
  /** Matching resolved monthly series on the engine side. */
  series: "pricePerUnit" | "volume" | "monthlyAmount";
  label: string;
  unit: InputUnit;
}

/** Labels follow the offering: products sell units, services sell sessions. */
export function revenueFields(type: RevenueDriver["type"], offering: Offering = "product"): SeriesFieldSpec[] {
  const item = offering === "service" ? "session" : "unit";
  switch (type) {
    case "unit_price_volume":
      return [
        { field: "price", series: "pricePerUnit", label: `Price per ${item}`, unit: "currency" },
        { field: "volume", series: "volume", label: `${item === "unit" ? "Units" : "Sessions"} sold / month`, unit: "count" },
      ];
    case "recurring_mrr":
      return [
        { field: "price", series: "pricePerUnit", label: "Fee per customer / month", unit: "currency" },
        { field: "volume", series: "volume", label: "Active customers", unit: "count" },
      ];
    case "monthly_direct":
      return [{ field: "amount", series: "monthlyAmount", label: "Monthly revenue", unit: "currency" }];
  }
}

/** Kept for callers that don't know the offering. */
export const REVENUE_FIELDS: Record<RevenueDriver["type"], SeriesFieldSpec[]> = {
  unit_price_volume: revenueFields("unit_price_volume"),
  recurring_mrr: revenueFields("recurring_mrr"),
  monthly_direct: revenueFields("monthly_direct"),
};

export const COST_CATEGORY_LABELS: Record<CostCategory, string> = {
  cogs: "Cost of sales",
  opex_rnd: "R&D",
  opex_sm: "Sales & marketing",
  opex_ga: "General & admin",
};

export const COST_TYPE_LABELS: Record<CostDriverType, string> = {
  fixed_monthly: "Fixed per month",
  percent_of_revenue: "% of revenue",
};

export const COST_INPUT: Record<CostDriverType, { label: string; unit: InputUnit; hint?: string }> = {
  fixed_monthly: { label: "Monthly cost", unit: "currency", hint: "Use a yearly step raise for rent escalations." },
  percent_of_revenue: { label: "Share of revenue", unit: "percent" },
};

export const DIRECT_KIND_LABELS: Record<DirectCostKind, string> = {
  per_unit: "Per unit / session",
  percent_of_revenue: "% of revenue",
  labor: "Staff time",
  fixed_monthly: "Fixed per month",
};

export const DIRECT_INPUT: Record<DirectCostKind, { label: string; unit: InputUnit; hint: string }> = {
  per_unit: { label: "Cost per unit", unit: "currency", hint: "Product cost, handling, packaging, consumables" },
  percent_of_revenue: { label: "Share of revenue", unit: "percent", hint: "Sales commission, card and platform fees" },
  labor: { label: "Hourly rate", unit: "currency", hint: "Technician or staff time: rate × minutes per session" },
  fixed_monthly: { label: "Monthly cost", unit: "currency", hint: "Device maintenance, licences dedicated to this driver" },
};

export const METHOD_LABELS: Record<DepreciationMethod, string> = {
  straight_line: "Straight-line",
  declining_balance: "Declining balance",
};
