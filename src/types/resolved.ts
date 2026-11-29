import type { MonthlySeries } from "./rules";

/**
 * Rules evaluated into monthly arrays: what the statement engine consumes. Kept free of Zod
 * and of the model schema so engine modules can import it without cycles.
 */

export interface ResolvedDirectCost {
  id: string;
  name: string;
  kind: "per_unit" | "percent_of_revenue" | "labor" | "fixed_monthly";
  /** per_unit amount, % (decimal), hourly rate, or monthly amount. */
  monthlyInputs: MonthlySeries;
  minutesPerUnit: number;
}

export interface ResolvedRevenue {
  id: string;
  name: string;
  enabled: boolean;
  unitId: string;
  offering: "product" | "service";
  type: "unit_price_volume" | "recurring_mrr" | "monthly_direct";
  pricePerUnit: MonthlySeries;
  volume: MonthlySeries;
  monthlyAmount: MonthlySeries;
  directCosts: ResolvedDirectCost[];
}

export interface ResolvedCost {
  id: string;
  name: string;
  enabled: boolean;
  unitId: string;
  category: "cogs" | "opex_rnd" | "opex_sm" | "opex_ga";
  type: "fixed_monthly" | "percent_of_revenue";
  revenueScope: "unit" | "company";
  monthlyInputs: MonthlySeries;
}

export interface ResolvedPayroll {
  id: string;
  title: string;
  enabled: boolean;
  unitId: string;
  category: "cogs" | "opex_rnd" | "opex_sm" | "opex_ga";
  headcount: MonthlySeries;
  /** Salary per person each month, after yearly raises. */
  salary: MonthlySeries;
  employerCostPct: number;
}

export interface ResolvedModel {
  config: {
    startDate: string;
    currency: string;
    horizonYears: 3 | 4 | 5;
    corporateTaxRate: number;
    dsoDays: number;
    dpoDays: number;
    initialCash: number;
    minCashBuffer: number;
    allocation: "none" | "revenue_share";
  };
  months: number;
  businessUnits: { id: string; name: string; central: boolean }[];
  revenueDrivers: ResolvedRevenue[];
  costDrivers: ResolvedCost[];
  payroll: ResolvedPayroll[];
  assets: {
    id: string; name: string; enabled: boolean; unitId: string; category: string; purchaseMonth: number; cost: number;
    usefulLifeMonths: number; method: "straight_line" | "declining_balance"; decliningRatePct: number; salvageValue: number;
  }[];
  debtItems: { id: string; name: string; enabled: boolean; principal: number; annualInterestRate: number; startMonth: number; termMonths: number }[];
}
