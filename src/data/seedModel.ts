import {
  MODEL_MONTHS,
  ModelStateSchema,
  type MonthlySeries,
  type ModelState,
} from "@/types/model";

/*
 * Seed inputs for a hybrid e-commerce + physical retail brand.
 * The helpers below only lay out *input assumptions* (flat values, ramps,
 * launch dates). They do no accounting: all statement math lives in src/engine/.
 */

/** The same value in every month. */
const flat = (value: number): MonthlySeries => Array(MODEL_MONTHS).fill(value);

/** Compounding monthly growth from a starting value, rounded to whole units. */
const growth = (start: number, monthlyRate: number): MonthlySeries =>
  Array.from({ length: MODEL_MONTHS }, (_, m) => Math.round(start * (1 + monthlyRate) ** m));

/** Zero before `fromMonth`, then follow `series` (e.g. a store that opens mid-year). */
const startingAt = (fromMonth: number, series: MonthlySeries): MonthlySeries =>
  series.map((v, m) => (m < fromMonth ? 0 : v));

/** Linear ramp from `start` to `end` across `rampMonths`, then hold at `end`. */
const ramp = (start: number, end: number, rampMonths: number): MonthlySeries =>
  Array.from({ length: MODEL_MONTHS }, (_, m) =>
    Math.round(m >= rampMonths ? end : start + ((end - start) * m) / rampMonths),
  );

/** Months are 0-indexed from config.startDate (2027-01 → month 0). */
const STORE_OPEN_MONTH = 3;

const seed: ModelState = {
  config: {
    startDate: "2027-01",
    currency: "USD",
    corporateTaxRate: 0.25,
    dsoDays: 5, // mostly card payments; small wholesale/marketplace receivables
    dpoDays: 30,
    initialCash: 500_000,
  },

  revenueDrivers: [
    {
      id: "rev-online",
      name: "Online Direct Sales",
      enabled: true,
      type: "unit_price_volume",
      pricePerUnit: ramp(65, 72, 24), // modest price increases over two years
      volume: growth(900, 0.05), // orders per month
      monthlyAmount: flat(0),
    },
    {
      id: "rev-flagship",
      name: "Flagship Store Revenue",
      enabled: true,
      type: "monthly_direct",
      pricePerUnit: flat(0),
      volume: flat(0),
      monthlyAmount: startingAt(STORE_OPEN_MONTH, ramp(0, 95_000, 15).map((v) => v + 35_000)),
    },
    {
      id: "rev-membership",
      name: "Members Club Subscription",
      enabled: false, // scenario toggle: off in the base case
      type: "recurring_mrr",
      pricePerUnit: flat(12), // monthly fee per member
      volume: startingAt(6, growth(150, 0.08)), // active members
      monthlyAmount: flat(0),
    },
  ],

  costDrivers: [
    {
      id: "cost-product-cogs",
      name: "Product COGS",
      enabled: true,
      category: "cogs",
      type: "percent_of_revenue",
      monthlyInputs: flat(0.42),
    },
    {
      id: "cost-fulfillment",
      name: "Fulfillment & Shipping",
      enabled: true,
      category: "cogs",
      type: "per_unit_sold", // per online order shipped
      monthlyInputs: flat(7.5),
    },
    {
      id: "cost-digital-marketing",
      name: "Digital Marketing",
      enabled: true,
      category: "opex_sm",
      type: "fixed_monthly",
      monthlyInputs: ramp(25_000, 45_000, 18),
    },
    {
      id: "cost-store-rent",
      name: "Store Rent",
      enabled: true,
      category: "opex_ga",
      type: "fixed_monthly",
      monthlyInputs: startingAt(1, flat(14_000)), // lease starts during buildout
    },
    {
      id: "cost-store-payroll",
      name: "Store Payroll",
      enabled: true,
      category: "opex_sm",
      type: "fixed_monthly",
      monthlyInputs: startingAt(STORE_OPEN_MONTH - 1, ramp(24_000, 32_000, 24)),
    },
    {
      id: "cost-ecom-platform",
      name: "E-commerce Platform & Product Dev",
      enabled: true,
      category: "opex_rnd",
      type: "fixed_monthly",
      monthlyInputs: flat(9_000),
    },
    {
      id: "cost-hq-ga",
      name: "HQ Salaries & Admin",
      enabled: true,
      category: "opex_ga",
      type: "fixed_monthly",
      monthlyInputs: ramp(30_000, 42_000, 24),
    },
  ],

  capexItems: [
    {
      id: "capex-store-buildout",
      name: "Store Buildout",
      enabled: true,
      purchaseMonth: 1,
      amount: 240_000,
      usefulLifeMonths: 84, // leasehold improvements, ~7-year lease
    },
    {
      id: "capex-pos-fixtures",
      name: "POS & Store Fixtures",
      enabled: true,
      purchaseMonth: 2,
      amount: 45_000,
      usefulLifeMonths: 36,
    },
  ],

  debtItems: [
    {
      id: "debt-seed-term-loan",
      name: "Seed Term Loan",
      enabled: true,
      principal: 300_000,
      annualInterestRate: 0.09,
      startMonth: 0,
      termMonths: 36,
    },
  ],
};

/** Validated at module load so a bad seed fails fast rather than in the engine. */
export const DEFAULT_MODEL_STATE: ModelState = ModelStateSchema.parse(seed);
