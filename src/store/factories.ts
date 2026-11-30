import { RAMP_PRESETS } from "@/engine/ramp";
import { flatRule, growthRule, zeroRule } from "@/engine/rules";
import type {
  Asset, BusinessUnit, CostCategory, CostDriver, DebtItem, DirectCost, DirectCostKind, ModelState, Offering, PayrollRole, Ramp,
  RevenueDriver, RevenueDriverType,
} from "@/types/model";

/** Defaults for newly added items. Values are placeholders the user is expected to edit. */

export const newId = (prefix: string) =>
  `${prefix}-${globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Math.random().toString(36).slice(2, 10)}`;

/** First non-central unit (where new items go by default), or the central one. */
export const defaultUnitId = (s: Pick<ModelState, "businessUnits">) =>
  (s.businessUnits.find((u) => !u.central) ?? s.businessUnits[0]).id;

export function newDirectCost(kind: DirectCostKind, offering: Offering = "product"): DirectCost {
  switch (kind) {
    case "per_unit":
      return { id: newId("dc"), name: offering === "product" ? "Product cost" : "Consumables", kind, rule: flatRule(offering === "product" ? 20 : 5), minutesPerUnit: 0 };
    case "percent_of_revenue":
      return { id: newId("dc"), name: offering === "product" ? "Payment fees" : "Commission", kind, rule: flatRule(offering === "product" ? 0.03 : 0.1), minutesPerUnit: 0 };
    case "labor":
      return { id: newId("dc"), name: "Staff time", kind, rule: flatRule(25), minutesPerUnit: 45 };
    case "fixed_monthly":
      return { id: newId("dc"), name: offering === "service" ? "Device maintenance" : "Dedicated fixed cost", kind, rule: flatRule(500), minutesPerUnit: 0 };
  }
}

/** Ramp-up preset that suits a new driver of this kind. */
export function defaultRamp(offering: Offering, type: RevenueDriverType): Ramp {
  const preset = RAMP_PRESETS.find((p) => p.id === (type === "recurring_mrr" ? "subscription" : offering === "service" ? "clinic" : "retail"))!;
  const matureValue = type === "monthly_direct" ? 20_000 : type === "recurring_mrr" ? 200 : offering === "service" ? 200 : 300;
  return { matureValue, ...preset.ramp };
}

export function newRevenueDriver(offering: Offering, type: RevenueDriverType, unitId: string): RevenueDriver {
  const service = offering === "service";
  return {
    id: newId("rev"),
    name: service ? (type === "recurring_mrr" ? "New membership" : "New service") : "New product",
    enabled: true,
    deployments: [{ unitId, openMonth: 0, scalePct: 100 }],
    growthMode: "ramp",
    ramp: defaultRamp(offering, type),
    season: null,
    offering,
    type,
    price: type === "monthly_direct" ? zeroRule() : flatRule(type === "recurring_mrr" ? 30 : service ? 80 : 50),
    volume: type === "monthly_direct" ? zeroRule() : growthRule(type === "recurring_mrr" ? 100 : 200, 3),
    amount: type === "monthly_direct" ? growthRule(10_000, 3) : zeroRule(),
    directCosts: service
      ? [newDirectCost("labor", offering), newDirectCost("percent_of_revenue", offering)]
      : [newDirectCost("per_unit", offering), newDirectCost("percent_of_revenue", offering)],
  };
}

export const newCostDriver = (category: CostCategory, unitId: string): CostDriver => ({
  id: newId("cost"),
  name: category === "opex_sm" ? "Marketing" : category === "opex_rnd" ? "Software & development" : category === "cogs" ? "Production overhead" : "New expense",
  enabled: true,
  unitId,
  category,
  type: "fixed_monthly",
  rule: flatRule(2_000),
  revenueScope: "unit",
});

export const newPayrollRole = (unitId: string, category: CostCategory = "opex_ga"): PayrollRole => ({
  id: newId("pay"),
  title: "New role",
  enabled: true,
  unitId,
  category,
  headcount: flatRule(1),
  monthlySalary: 4_000,
  annualRaisePct: 4,
  employerCostPct: 12,
});

export const newAsset = (unitId: string): Asset => ({
  id: newId("asset"),
  name: "New asset",
  enabled: true,
  unitId,
  category: "Equipment",
  purchaseMonth: 0,
  cost: 20_000,
  usefulLifeMonths: 60,
  method: "straight_line",
  decliningRatePct: 40,
  salvageValue: 0,
});

export const newDebtItem = (): DebtItem => ({
  id: newId("debt"),
  name: "New term loan",
  enabled: true,
  principal: 100_000,
  annualInterestRate: 0.08,
  startMonth: 0,
  termMonths: 36,
});

export const newBusinessUnit = (name = "New business unit"): BusinessUnit => ({ id: newId("bu"), name, central: false });

/** Sensible starting rule when a cost switches type (the units of the input differ). */
export const defaultCostRule = (type: CostDriver["type"]) => flatRule(type === "percent_of_revenue" ? 0.05 : 2_000);
