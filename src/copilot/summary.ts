import type { ModelState } from "@/types/model";
import type { StateSummary } from "./schemas";

/** Compact, number-free description of the model for the co-pilot prompt. */
export function summarizeState(state: ModelState): StateSummary {
  const { config } = state;
  return {
    currency: config.currency,
    startDate: config.startDate,
    corporateTaxRate: config.corporateTaxRate,
    dsoDays: config.dsoDays,
    dpoDays: config.dpoDays,
    revenueDrivers: state.revenueDrivers.map(({ id, name, enabled, type }) => ({ id, name, enabled, type })),
    costDrivers: state.costDrivers.map(({ id, name, enabled, category, type }) => ({ id, name, enabled, category, type })),
    capexItems: state.capexItems.map(({ id, name, enabled }) => ({ id, name, enabled })),
    debtItems: state.debtItems.map(({ id, name, enabled }) => ({ id, name, enabled })),
  };
}
