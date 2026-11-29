import { endOfYear, sumByYear, total } from "./annualSummary";
import type { CalculatedModel } from "./types";
import { buildUnitPnl } from "./unitPnl";

/**
 * Executive & investor dashboard figures. Pure aggregation of the calculated model;
 * the UI only formats what comes out of here.
 */

export interface DashboardYear {
  revenue: number;
  /** Growth vs the prior year (null for Year 1 or a zero base). */
  growth: number | null;
  grossMargin: number;
  ebitda: number;
  ebitdaMargin: number;
  netIncome: number;
  endingCash: number;
  headcount: number;
  revenuePerHead: number;
}

export interface UnitSummary { id: string; name: string; central: boolean; revenue: number; ebitda: number; margin: number; share: number }

export interface DriverEconomics {
  id: string;
  name: string;
  offering: "product" | "service";
  revenue: number;
  directCosts: number;
  grossMargin: number;
  units: number;
  /** Average price and gross profit per unit / session / customer-month (null for monthly-amount drivers). */
  pricePerUnit: number | null;
  profitPerUnit: number | null;
}

export interface Dashboard {
  years: DashboardYear[];
  totalRevenue: number;
  /** Compound annual growth from Year 1 to the final year (null if Year 1 revenue is 0). */
  revenueCagr: number | null;
  /** First month from which EBITDA stays positive to the end (null = never). */
  ebitdaBreakevenMonth: number | null;
  /** First month from which operating cash flow stays positive (null = never). */
  cashBreakevenMonth: number | null;
  /** Largest drop of cash below the opening balance = funding the plan consumes. */
  maxCashBurn: number;
  minCash: { value: number; month: number };
  units: UnitSummary[];
  drivers: DriverEconomics[];
}

const ratio = (a: number, b: number) => (b === 0 ? 0 : a / b);

/** First index from which every value is > 0. */
export function sustainedPositiveFrom(values: number[]): number | null {
  let i = values.length;
  while (i > 0 && values[i - 1] > 0) i--;
  return i < values.length ? i : null;
}

export function buildDashboard(calc: CalculatedModel): Dashboard {
  const { incomeStatement: is, cashFlow: cf, schedules } = calc;
  const rev = sumByYear(is.totalRevenue);
  const gp = sumByYear(is.grossProfit);
  const ebitda = sumByYear(is.ebitda);
  const ni = sumByYear(is.netIncome);
  const cash = endOfYear(cf.endingCash);
  const heads = endOfYear(schedules.payroll.headcount);
  const years = rev.map((r, y): DashboardYear => ({
    revenue: r,
    growth: y === 0 || rev[y - 1] === 0 ? null : r / rev[y - 1] - 1,
    grossMargin: ratio(gp[y], r),
    ebitda: ebitda[y],
    ebitdaMargin: ratio(ebitda[y], r),
    netIncome: ni[y],
    endingCash: cash[y],
    headcount: heads[y],
    revenuePerHead: ratio(r, heads[y]),
  }));

  const totalRevenue = total(is.totalRevenue);
  const n = rev.length;
  const minValue = Math.min(...cf.endingCash);
  const opening = calc.inputs.config.initialCash;
  const pnl = buildUnitPnl(calc);
  const units = pnl.map((u): UnitSummary => {
    const r = total(u.revenue);
    const e = total(u.ebitda);
    return { id: u.id, name: u.name, central: u.central, revenue: r, ebitda: e, margin: ratio(e, r), share: ratio(r, totalRevenue) };
  });
  const drivers = schedules.revenue.byDriver.filter((d) => d.enabled).map((d): DriverEconomics => {
    const r = total(d.revenue);
    const dc = total(d.directCostTotal);
    const u = total(d.units);
    const offering = calc.inputs.revenueDrivers.find((x) => x.id === d.id)?.offering ?? "product";
    return {
      id: d.id, name: d.name, offering, revenue: r, directCosts: dc, grossMargin: ratio(r - dc, r), units: u,
      pricePerUnit: u > 0 ? r / u : null, profitPerUnit: u > 0 ? (r - dc) / u : null,
    };
  });

  return {
    years,
    totalRevenue,
    revenueCagr: n > 1 && rev[0] > 0 && rev[n - 1] > 0 ? (rev[n - 1] / rev[0]) ** (1 / (n - 1)) - 1 : null,
    ebitdaBreakevenMonth: sustainedPositiveFrom(is.ebitda),
    cashBreakevenMonth: sustainedPositiveFrom(cf.operatingCashFlow),
    maxCashBurn: Math.max(0, opening - minValue),
    minCash: { value: minValue, month: cf.endingCash.indexOf(minValue) },
    units,
    drivers,
  };
}

