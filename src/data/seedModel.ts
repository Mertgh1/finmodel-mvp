import { flatRule, growthRule, zeroRule } from "@/engine/rules";
import { MODEL_VERSION, ModelStateSchema, type DirectCost, type ModelState, type Ramp, type Rule } from "@/types/model";

/*
 * Sample model: a lifestyle brand with an online shop and a flagship store (two business
 * units plus a central HQ), product and service drivers with their direct costs, a payroll
 * plan, an asset register and a loan. Everything is a rule the user can open and change.
 */

const STORE_OPEN = 3; // Month 4

const cost = (id: string, name: string, kind: DirectCost["kind"], rule: Rule, minutesPerUnit = 0): DirectCost =>
  ({ id, name, kind, rule, minutesPerUnit });

/** A driver following its own custom rule, sold in one unit from Month 1. */
const ruleIn = (unitId: string, matureValue: number) => ({
  deployments: [{ unitId, openMonth: 0, scalePct: 100 }],
  growthMode: "rule" as const,
  ramp: { matureValue, startPct: 100, monthsToMature: 0, shape: "fast_then_slow", matureGrowthPct: 0 } satisfies Ramp,
  season: null,
});

/** Flagship store: opens at $54k/month, +7%/month in its first year, then +0.5%/month, seasonal. */
const storeSales: Rule = {
  ...flatRule(54_000, STORE_OPEN),
  phases: [
    { fromMonth: STORE_OPEN, growthPct: 7, basis: "monthly", resetValue: null },
    { fromMonth: STORE_OPEN + 12, growthPct: 0.5, basis: "monthly", resetValue: null },
  ],
  seasonality: [0.85, 0.9, 1, 1, 1, 0.95, 0.95, 1, 1, 1.05, 1.2, 1.4],
};

/** Store associates: 4 at opening, 6 from Month 16 (a hiring step). */
const associates: Rule = {
  ...flatRule(4, STORE_OPEN - 1),
  phases: [{ fromMonth: STORE_OPEN + 12, growthPct: 0, basis: "monthly", resetValue: 6 }],
};

const seed: ModelState = {
  version: MODEL_VERSION,
  business: {
    name: "Northwind Goods",
    description: "Direct-to-consumer lifestyle brand selling online, opening a flagship store with styling services in its fourth month.",
  },
  config: {
    startDate: "2027-01", currency: "USD", horizonYears: 3, corporateTaxRate: 0.25, dsoDays: 5, dpoDays: 30,
    initialCash: 650_000, minCashBuffer: 100_000, allocation: "revenue_share",
  },
  businessUnits: [
    { id: "bu-online", name: "Online shop", central: false },
    { id: "bu-store", name: "Flagship store", central: false },
    { id: "bu-hq", name: "Central / HQ", central: true },
  ],
  revenueDrivers: [
    {
      id: "rev-online", name: "Online product sales", enabled: true, ...ruleIn("bu-online", 900), offering: "product", type: "unit_price_volume",
      price: growthRule(65, 5, "annual_step"), volume: growthRule(900, 5, "monthly"), amount: zeroRule(),
      directCosts: [
        cost("dc-online-product", "Product cost", "per_unit", growthRule(24, 3, "annual_step")),
        cost("dc-online-fulfil", "Fulfilment & shipping", "per_unit", growthRule(7.5, 3, "annual_step")),
        cost("dc-online-fees", "Payment fees", "percent_of_revenue", flatRule(0.029)),
      ],
    },
    {
      id: "rev-store", name: "Store product sales", enabled: true, ...ruleIn("bu-store", 54_000), offering: "product", type: "monthly_direct",
      price: zeroRule(), volume: zeroRule(), amount: storeSales,
      directCosts: [
        cost("dc-store-goods", "Cost of goods", "percent_of_revenue", flatRule(0.42, STORE_OPEN)),
        cost("dc-store-fees", "Card fees", "percent_of_revenue", flatRule(0.02, STORE_OPEN)),
      ],
    },
    {
      // Ramp-up: opens with the store at 30% of a mature 260 sessions/month, mature after 12 months.
      id: "rev-styling", name: "Styling sessions", enabled: true, offering: "service", type: "unit_price_volume",
      deployments: [{ unitId: "bu-store", openMonth: STORE_OPEN, scalePct: 100 }],
      growthMode: "ramp",
      ramp: { matureValue: 260, startPct: 30, monthsToMature: 12, shape: "fast_then_slow", matureGrowthPct: 5 },
      season: { onMonths: [10, 11], offMonths: [0, 1], onPct: 25, offPct: 20 },
      price: growthRule(90, 5, "annual_step", STORE_OPEN), volume: growthRule(120, 4, "monthly", STORE_OPEN), amount: zeroRule(),
      directCosts: [
        cost("dc-styling-time", "Stylist time", "labor", growthRule(32, 4, "annual_step", STORE_OPEN), 60),
        cost("dc-styling-supplies", "Consumables", "per_unit", flatRule(6, STORE_OPEN)),
        cost("dc-styling-commission", "Stylist commission", "percent_of_revenue", flatRule(0.1, STORE_OPEN)),
      ],
    },
    {
      id: "rev-membership", name: "Members club", enabled: false, ...ruleIn("bu-online", 150), offering: "service", type: "recurring_mrr",
      price: flatRule(12, 6), volume: growthRule(150, 8, "monthly", 6), amount: zeroRule(), directCosts: [],
    },
  ],
  costDrivers: [
    {
      id: "cost-marketing", name: "Digital marketing", enabled: true, unitId: "bu-online", category: "opex_sm", type: "fixed_monthly",
      rule: { ...flatRule(25_000), phases: [
        { fromMonth: 0, growthPct: 3, basis: "monthly", resetValue: null },
        { fromMonth: 18, growthPct: 0, basis: "monthly", resetValue: null },
      ] }, revenueScope: "unit",
    },
    { id: "cost-platform", name: "E-commerce platform", enabled: true, unitId: "bu-online", category: "opex_rnd", type: "fixed_monthly", rule: flatRule(4_000), revenueScope: "unit" },
    { id: "cost-store-rent", name: "Store rent", enabled: true, unitId: "bu-store", category: "opex_ga", type: "fixed_monthly", rule: growthRule(14_000, 4, "annual_step", 1), revenueScope: "unit" },
    { id: "cost-store-utilities", name: "Store utilities", enabled: true, unitId: "bu-store", category: "opex_ga", type: "fixed_monthly", rule: growthRule(1_800, 3, "annual_step", STORE_OPEN), revenueScope: "unit" },
    { id: "cost-hq-office", name: "HQ office & admin", enabled: true, unitId: "bu-hq", category: "opex_ga", type: "fixed_monthly", rule: growthRule(6_000, 3, "annual_step"), revenueScope: "unit" },
  ],
  payroll: [
    { id: "pay-ceo", title: "Founder / CEO", enabled: true, unitId: "bu-hq", category: "opex_ga", headcount: flatRule(1), monthlySalary: 12_000, annualRaisePct: 0, employerCostPct: 12 },
    { id: "pay-finance", title: "Finance & admin", enabled: true, unitId: "bu-hq", category: "opex_ga", headcount: flatRule(1, 2), monthlySalary: 6_500, annualRaisePct: 4, employerCostPct: 12 },
    { id: "pay-dev", title: "Web developer", enabled: true, unitId: "bu-online", category: "opex_rnd", headcount: flatRule(1), monthlySalary: 8_000, annualRaisePct: 5, employerCostPct: 12 },
    { id: "pay-associates", title: "Store associates", enabled: true, unitId: "bu-store", category: "opex_sm", headcount: associates, monthlySalary: 3_800, annualRaisePct: 4, employerCostPct: 15 },
  ],
  assets: [
    { id: "asset-fitout", name: "Store fit-out", enabled: true, unitId: "bu-store", category: "Leasehold improvements", purchaseMonth: 1, cost: 240_000, usefulLifeMonths: 84, method: "straight_line", decliningRatePct: 0, salvageValue: 0 },
    { id: "asset-fixtures", name: "POS & fixtures", enabled: true, unitId: "bu-store", category: "Equipment", purchaseMonth: 2, cost: 45_000, usefulLifeMonths: 60, method: "declining_balance", decliningRatePct: 40, salvageValue: 2_000 },
    { id: "asset-laptops", name: "Laptops & IT", enabled: true, unitId: "bu-hq", category: "IT equipment", purchaseMonth: 0, cost: 12_000, usefulLifeMonths: 36, method: "straight_line", decliningRatePct: 0, salvageValue: 0 },
  ],
  debtItems: [
    { id: "debt-seed-term-loan", name: "Seed term loan", enabled: true, principal: 300_000, annualInterestRate: 0.09, startMonth: 0, termMonths: 36 },
  ],
  scenarios: {
    worst: { revenueLevelPct: -15, growthChangePct: -30, variableCostChangePct: 10, fixedCostChangePct: 5, launchDelayMonths: 3, dsoChangeDays: 15, capexChangePct: 10 },
    best: { revenueLevelPct: 10, growthChangePct: 20, variableCostChangePct: -5, fixedCostChangePct: -3, launchDelayMonths: 0, dsoChangeDays: 0, capexChangePct: 0 },
  },
  cashActuals: [],
};

/** Validated at module load so a bad seed fails fast rather than in the engine. */
export const DEFAULT_MODEL_STATE: ModelState = ModelStateSchema.parse(seed);
