import type { ModelState } from "@/types/model";
import type { StateSummary } from "./schemas";

/** Compact, number-free description of the model for the co-pilot prompt. */
export function summarizeState(state: ModelState): StateSummary {
  const { config } = state;
  return {
    businessName: state.business.name,
    businessDescription: state.business.description,
    currency: config.currency,
    startDate: config.startDate,
    horizonYears: config.horizonYears,
    corporateTaxRate: config.corporateTaxRate,
    dsoDays: config.dsoDays,
    dpoDays: config.dpoDays,
    businessUnits: state.businessUnits,
    revenueDrivers: state.revenueDrivers.map((d) => ({
      id: d.id, name: d.name, enabled: d.enabled, unitId: d.deployments[0].unitId, offering: d.offering, type: d.type,
      directCosts: d.directCosts.map((c) => `${c.name} (${c.kind})`),
    })),
    costDrivers: state.costDrivers.map(({ id, name, enabled, unitId, category, type }) => ({ id, name, enabled, unitId, category, type })),
    payroll: state.payroll.map(({ id, title, enabled, unitId, category }) => ({ id, name: title, enabled, unitId, category })),
    assets: state.assets.map(({ id, name, enabled, unitId }) => ({ id, name, enabled, unitId })),
    debtItems: state.debtItems.map(({ id, name, enabled }) => ({ id, name, enabled })),
  };
}
