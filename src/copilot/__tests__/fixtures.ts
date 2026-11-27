import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import type { AiProposal } from "../schemas";
import { summarizeState } from "../summary";

export const SUMMARY = summarizeState(DEFAULT_MODEL_STATE);

/** What Claude might return for the B2B wholesale example. */
export function b2bProposal(): AiProposal {
  return {
    revenueDrivers: [{
      targetId: null,
      name: "B2B Wholesale",
      type: "monthly_direct",
      pricePerUnit: [],
      volume: [],
      monthlyAmount: [{ fromMonth: 5, value: 40_000, growthPct: 7, basis: "monthly" }],
    }],
    costDrivers: [
      {
        targetId: null,
        name: "Warehouse Lease",
        category: "opex_ga",
        type: "fixed_monthly",
        monthlyInputs: [{ fromMonth: 4, value: 8_000, growthPct: 4, basis: "annual_step" }],
        linkedTo: [],
      },
      {
        targetId: "cost-store-rent",
        name: "Store Rent",
        category: "opex_ga",
        type: "fixed_monthly",
        monthlyInputs: [
          { fromMonth: 1, value: 14_000, growthPct: 0, basis: "monthly" },
          { fromMonth: 12, value: 15_000, growthPct: 0, basis: "monthly" },
        ],
        linkedTo: [],
      },
      {
        targetId: null,
        name: "Wholesale COGS",
        category: "cogs",
        type: "percent_of_revenue",
        monthlyInputs: [{ fromMonth: 5, value: 0.55, growthPct: 0, basis: "monthly" }],
        linkedTo: ["B2B Wholesale"],
      },
    ],
    capexItems: [{ targetId: null, name: "Warehouse Shelving", purchaseMonth: 3, amount: 60_000, usefulLifeMonths: 36 }],
    debtItems: [],
    filledGaps: ["Assumed a 36-month straight-line useful life for shelving."],
    followUpQuestions: ["What payment terms will wholesale customers get?"],
    summary: "Adds a wholesale channel from Month 6 with a warehouse lease and shelving.",
  };
}
