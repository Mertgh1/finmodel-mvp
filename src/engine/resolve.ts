import { horizonMonths, type ModelState, type ResolvedModel } from "@/types/model";
import { evaluateRule, ruleContext } from "./rules";
import { zeros } from "./series";

/**
 * Evaluates every rule in the model into monthly series of the horizon's length.
 * Unused rules for a revenue type resolve to zeros so totals can't pick up stale inputs.
 */
export function resolveModel(state: ModelState): ResolvedModel {
  const months = horizonMonths(state.config);
  const ctx = ruleContext(state.config.startDate, months);
  const evalRule = (r: Parameters<typeof evaluateRule>[0]) => evaluateRule(r, ctx);

  return {
    config: state.config,
    months,
    revenueDrivers: state.revenueDrivers.map((d) => {
      const direct = d.type === "monthly_direct";
      return {
        id: d.id,
        name: d.name,
        enabled: d.enabled,
        type: d.type,
        pricePerUnit: direct ? zeros(months) : evalRule(d.price),
        volume: direct ? zeros(months) : evalRule(d.volume),
        monthlyAmount: direct ? evalRule(d.amount) : zeros(months),
      };
    }),
    costDrivers: state.costDrivers.map((d) => ({
      id: d.id,
      name: d.name,
      enabled: d.enabled,
      category: d.category,
      type: d.type,
      monthlyInputs: evalRule(d.rule),
      linkedStreamIds: d.linkedStreamIds,
    })),
    capexItems: state.capexItems,
    debtItems: state.debtItems,
  };
}
