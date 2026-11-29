import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import type { AiProposal } from "../schemas";
import { summarizeState } from "../summary";

export const SUMMARY = summarizeState(DEFAULT_MODEL_STATE);

const flat = (fromMonth: number, value: number) => [{ fromMonth, value, growthPct: 0, basis: "monthly" as const }];

/** What Claude might return for "launch a B2B wholesale unit and a laser hair-removal service". */
export function b2bProposal(): AiProposal {
  return {
    revenueDrivers: [
      {
        targetId: null, name: "B2B Wholesale", unitName: "Wholesale", offering: "product", type: "monthly_direct",
        pricePerUnit: [], volume: [], monthlyAmount: [{ fromMonth: 5, value: 40_000, growthPct: 7, basis: "monthly" }],
        directCosts: [{ name: "Wholesale COGS", kind: "percent_of_revenue", curve: flat(5, 0.55), minutesPerUnit: 0 }],
      },
      {
        targetId: null, name: "Laser hair removal", unitName: "Flagship store", offering: "service", type: "unit_price_volume",
        pricePerUnit: flat(3, 120), volume: [{ fromMonth: 3, value: 80, growthPct: 5, basis: "monthly" }], monthlyAmount: [],
        directCosts: [
          { name: "Technician time", kind: "labor", curve: flat(3, 30), minutesPerUnit: 45 },
          { name: "Device maintenance", kind: "fixed_monthly", curve: flat(3, 600), minutesPerUnit: 0 },
        ],
      },
    ],
    costDrivers: [
      { targetId: null, name: "Warehouse lease", unitName: "Wholesale", category: "opex_ga", type: "fixed_monthly",
        monthlyInputs: [{ fromMonth: 4, value: 8_000, growthPct: 4, basis: "annual_step" }], revenueScope: "unit" },
      { targetId: "cost-store-rent", name: "Store rent", unitName: "Flagship store", category: "opex_ga", type: "fixed_monthly",
        monthlyInputs: [{ fromMonth: 1, value: 14_000, growthPct: 0, basis: "monthly" }, { fromMonth: 12, value: 15_000, growthPct: 0, basis: "monthly" }],
        revenueScope: "unit" },
    ],
    payroll: [
      { targetId: null, title: "Wholesale account manager", unitName: "Wholesale", category: "opex_sm",
        headcount: flat(4, 1), monthlySalary: 5_500, annualRaisePct: 4, employerCostPct: 12 },
    ],
    assets: [
      { targetId: null, name: "Warehouse shelving", unitName: "Wholesale", category: "Equipment", purchaseMonth: 3, cost: 60_000,
        usefulLifeMonths: 60, method: "declining_balance", decliningRatePct: 30, salvageValue: 3_000 },
    ],
    debtItems: [],
    filledGaps: ["Assumed a 5-year declining-balance life for shelving."],
    followUpQuestions: ["What payment terms will wholesale customers get?"],
    summary: "Adds a wholesale unit from Month 6 and a laser hair-removal service in the store.",
  };
}
