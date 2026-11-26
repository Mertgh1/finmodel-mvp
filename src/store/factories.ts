import { flatSeries } from "@/engine/inputHelpers";
import type {
  CapexItem,
  CostCategory,
  CostDriver,
  DebtItem,
  RevenueDriver,
  RevenueDriverType,
} from "@/types/model";

/** Defaults for newly added items. Values are placeholders the user is expected to edit. */

export const newId = (prefix: string) =>
  `${prefix}-${globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Math.random().toString(36).slice(2, 10)}`;

const REVENUE_NAMES: Record<RevenueDriverType, string> = {
  unit_price_volume: "New Product Line",
  recurring_mrr: "New Subscription",
  monthly_direct: "New Revenue Stream",
};

export function newRevenueDriver(type: RevenueDriverType = "unit_price_volume"): RevenueDriver {
  return {
    id: newId("rev"),
    name: REVENUE_NAMES[type],
    enabled: true,
    type,
    pricePerUnit: flatSeries(type === "recurring_mrr" ? 20 : 50),
    volume: flatSeries(type === "recurring_mrr" ? 100 : 200),
    monthlyAmount: flatSeries(type === "monthly_direct" ? 10_000 : 0),
  };
}

const COST_NAMES: Record<CostCategory, string> = {
  cogs: "New COGS Line",
  opex_rnd: "New R&D Expense",
  opex_sm: "New Sales & Marketing Expense",
  opex_ga: "New G&A Expense",
};

export function newCostDriver(category: CostCategory = "opex_ga"): CostDriver {
  const isCogs = category === "cogs";
  return {
    id: newId("cost"),
    name: COST_NAMES[category],
    enabled: true,
    category,
    type: isCogs ? "percent_of_revenue" : "fixed_monthly",
    monthlyInputs: flatSeries(isCogs ? 0.1 : 5_000),
  };
}

export const newCapexItem = (): CapexItem => ({
  id: newId("capex"),
  name: "New Equipment",
  enabled: true,
  purchaseMonth: 0,
  amount: 50_000,
  usefulLifeMonths: 36,
});

export const newDebtItem = (): DebtItem => ({
  id: newId("debt"),
  name: "New Term Loan",
  enabled: true,
  principal: 100_000,
  annualInterestRate: 0.08,
  startMonth: 0,
  termMonths: 36,
});

/** Sensible starting inputs when a cost driver switches type (units differ per type). */
export function defaultCostInputs(type: CostDriver["type"]) {
  return flatSeries(type === "percent_of_revenue" ? 0.1 : type === "per_unit_sold" ? 5 : 5_000);
}
