import type { CostCategory, CostDriverType, RevenueDriverType } from "@/types/model";
import type { NumberFormat } from "./styles";

/** Export-side labels (kept separate from UI labels so the export has no React dependency). */

interface RevenueField {
  field: "pricePerUnit" | "volume" | "monthlyAmount";
  label: string;
  unit: string;
  fmt: NumberFormat;
}

export const REVENUE_FIELD_LABELS: Record<RevenueDriverType, { typeLabel: string; fields: RevenueField[] }> = {
  unit_price_volume: {
    typeLabel: "Price × Volume",
    fields: [
      { field: "pricePerUnit", label: "Price per Unit", unit: "$ / unit", fmt: "currency2" },
      { field: "volume", label: "Units Sold", unit: "units / month", fmt: "number" },
    ],
  },
  recurring_mrr: {
    typeLabel: "Recurring (MRR)",
    fields: [
      { field: "pricePerUnit", label: "Revenue per Customer", unit: "$ / customer / month", fmt: "currency2" },
      { field: "volume", label: "Active Customers", unit: "customers", fmt: "number" },
    ],
  },
  monthly_direct: {
    typeLabel: "Direct monthly amount",
    fields: [{ field: "monthlyAmount", label: "Monthly Revenue", unit: "$ / month", fmt: "currency" }],
  },
};

export const COST_LABELS = {
  category: {
    cogs: "COGS",
    opex_rnd: "R&D",
    opex_sm: "Sales & Marketing",
    opex_ga: "G&A",
  } satisfies Record<CostCategory, string>,
  type: {
    fixed_monthly: "Fixed $ / month",
    percent_of_revenue: "% of revenue",
    per_unit_sold: "$ per unit sold",
  } satisfies Record<CostDriverType, string>,
};
