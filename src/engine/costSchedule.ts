import type { CostCategory, MonthlySeries, ResolvedCost } from "@/types/model";
import type { PayrollSchedule } from "./payrollSchedule";
import type { RevenueSchedule } from "./revenueSchedule";
import { mul, sumAll, zeros } from "./series";

export interface CostLine {
  id: string;
  name: string;
  enabled: boolean;
  unitId: string;
  category: CostCategory;
  cost: MonthlySeries;
}

/** Totals by category combine general costs and payroll. */
export interface CostSchedule {
  byDriver: CostLine[];
  /** Direct costs of revenue drivers + COGS-category general costs and payroll. */
  cogs: MonthlySeries;
  /** COGS excluding payroll: the purchases that accounts payable is based on. */
  purchases: MonthlySeries;
  opexRnd: MonthlySeries;
  opexSm: MonthlySeries;
  opexGa: MonthlySeries;
  totalOpex: MonthlySeries;
}

/** Revenue a percent-of-revenue cost applies to: its own unit's, or the company's. */
export function costRevenueBase(d: ResolvedCost, revenue: RevenueSchedule, months: number): MonthlySeries {
  return d.revenueScope === "company"
    ? revenue.total
    : sumAll(revenue.byDriver.flatMap((l) => l.byUnit.filter((u) => u.unitId === d.unitId).map((u) => u.revenue)), months);
}

export function driverCost(d: ResolvedCost, revenue: RevenueSchedule, months: number): MonthlySeries {
  if (!d.enabled) return zeros(months);
  return d.type === "fixed_monthly" ? [...d.monthlyInputs] : mul(d.monthlyInputs, costRevenueBase(d, revenue, months));
}

export function buildCostSchedule(
  drivers: ResolvedCost[], revenue: RevenueSchedule, payroll: PayrollSchedule, months: number,
): CostSchedule {
  const byDriver: CostLine[] = drivers.map((d) => ({
    id: d.id, name: d.name, enabled: d.enabled, unitId: d.unitId, category: d.category, cost: driverCost(d, revenue, months),
  }));
  const general = (c: CostCategory) => sumAll(byDriver.filter((l) => l.category === c).map((l) => l.cost), months);
  const withPayroll = (c: CostCategory) => sumAll([general(c), payroll.byCategory[c]], months);

  const opexRnd = withPayroll("opex_rnd");
  const opexSm = withPayroll("opex_sm");
  const opexGa = withPayroll("opex_ga");
  const purchases = sumAll([revenue.directCosts, general("cogs")], months);
  return {
    byDriver,
    cogs: sumAll([purchases, payroll.byCategory.cogs], months),
    purchases,
    opexRnd,
    opexSm,
    opexGa,
    totalOpex: sumAll([opexRnd, opexSm, opexGa], months),
  };
}
