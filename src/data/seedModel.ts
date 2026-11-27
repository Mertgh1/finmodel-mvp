import { flatRule, growthRule, zeroRule } from "@/engine/rules";
import { ModelStateSchema, type ModelState, type Rule } from "@/types/model";

/*
 * Sample model: a hybrid e-commerce + flagship-store brand, expressed entirely as rules.
 * Each input says where it starts and how it grows; the engine produces the months.
 */

/** Months are 0-indexed from config.startDate (2027-01 → month 0). */
const STORE_OPEN_MONTH = 3;

/** Flagship store: opens at $54k/month, ramps +7%/month for its first year, then +0.5%/month. */
const storeRamp: Rule = {
  ...flatRule(54_000, STORE_OPEN_MONTH),
  phases: [
    { fromMonth: STORE_OPEN_MONTH, growthPct: 7, basis: "monthly", resetValue: null },
    { fromMonth: STORE_OPEN_MONTH + 12, growthPct: 0.5, basis: "monthly", resetValue: null },
  ],
  // Retail seasonality: quiet January, holiday peak in November–December.
  seasonality: [0.85, 0.9, 1, 1, 1, 0.95, 0.95, 1, 1, 1.05, 1.2, 1.4],
};

/** Digital marketing: $25k, +3%/month for 18 months, then held flat. */
const marketing: Rule = {
  ...flatRule(25_000),
  phases: [
    { fromMonth: 0, growthPct: 3, basis: "monthly", resetValue: null },
    { fromMonth: 18, growthPct: 0, basis: "monthly", resetValue: null },
  ],
};

const seed: ModelState = {
  business: {
    name: "Northwind Goods",
    description:
      "Direct-to-consumer lifestyle brand selling online, opening a flagship store in its fourth month.",
  },
  config: {
    startDate: "2027-01",
    currency: "USD",
    horizonYears: 3,
    corporateTaxRate: 0.25,
    dsoDays: 5, // mostly card payments
    dpoDays: 30,
    initialCash: 500_000,
  },

  revenueDrivers: [
    {
      id: "rev-online",
      name: "Online Direct Sales",
      enabled: true,
      type: "unit_price_volume",
      price: growthRule(65, 5, "annual_step"), // price list rises 5% each year
      volume: growthRule(900, 5, "monthly"), // orders +5%/month
      amount: zeroRule(),
    },
    {
      id: "rev-flagship",
      name: "Flagship Store Revenue",
      enabled: true,
      type: "monthly_direct",
      price: zeroRule(),
      volume: zeroRule(),
      amount: storeRamp,
    },
    {
      id: "rev-membership",
      name: "Members Club Subscription",
      enabled: false, // scenario toggle: off in the base case
      type: "recurring_mrr",
      price: flatRule(12, 6), // $12 per member per month
      volume: growthRule(150, 8, "monthly", 6), // members from Month 7, +8%/month
      amount: zeroRule(),
    },
  ],

  costDrivers: [
    {
      id: "cost-product-cogs", name: "Product COGS", enabled: true, category: "cogs",
      type: "percent_of_revenue", rule: flatRule(0.42),
      linkedStreamIds: ["rev-online", "rev-flagship"], // product sales only, not memberships
    },
    {
      id: "cost-fulfillment", name: "Fulfillment & Shipping", enabled: true, category: "cogs",
      type: "per_unit_sold", rule: growthRule(7.5, 3, "annual_step"), linkedStreamIds: ["rev-online"],
    },
    {
      id: "cost-digital-marketing", name: "Digital Marketing", enabled: true, category: "opex_sm",
      type: "fixed_monthly", rule: marketing, linkedStreamIds: [],
    },
    {
      id: "cost-store-rent", name: "Store Rent", enabled: true, category: "opex_ga",
      type: "fixed_monthly", rule: growthRule(14_000, 4, "annual_step", 1), // lease from Month 2, +4%/year
      linkedStreamIds: [],
    },
    {
      id: "cost-store-payroll", name: "Store Payroll", enabled: true, category: "opex_sm",
      type: "fixed_monthly", rule: growthRule(24_000, 5, "annual_step", STORE_OPEN_MONTH - 1), // yearly raises
      linkedStreamIds: [],
    },
    {
      id: "cost-ecom-platform", name: "E-commerce Platform & Product Dev", enabled: true, category: "opex_rnd",
      type: "fixed_monthly", rule: flatRule(9_000), linkedStreamIds: [],
    },
    {
      id: "cost-hq-ga", name: "HQ Salaries & Admin", enabled: true, category: "opex_ga",
      type: "fixed_monthly", rule: growthRule(30_000, 8, "annual_step"), linkedStreamIds: [],
    },
  ],

  capexItems: [
    { id: "capex-store-buildout", name: "Store Buildout", enabled: true, purchaseMonth: 1, amount: 240_000, usefulLifeMonths: 84 },
    { id: "capex-pos-fixtures", name: "POS & Store Fixtures", enabled: true, purchaseMonth: 2, amount: 45_000, usefulLifeMonths: 36 },
  ],

  debtItems: [
    { id: "debt-seed-term-loan", name: "Seed Term Loan", enabled: true, principal: 300_000, annualInterestRate: 0.09, startMonth: 0, termMonths: 36 },
  ],

  scenarios: {
    worst: { revenueLevelPct: -15, growthChangePct: -30, variableCostChangePct: 10, fixedCostChangePct: 5, launchDelayMonths: 3, dsoChangeDays: 15, capexChangePct: 10 },
    best: { revenueLevelPct: 10, growthChangePct: 20, variableCostChangePct: -5, fixedCostChangePct: -3, launchDelayMonths: 0, dsoChangeDays: 0, capexChangePct: 0 },
  },
};

/** Validated at module load so a bad seed fails fast rather than in the engine. */
export const DEFAULT_MODEL_STATE: ModelState = ModelStateSchema.parse(seed);
