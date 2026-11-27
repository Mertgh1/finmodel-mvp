import type { CostCategory, MonthlySeries, ResolvedCost } from "@/types/model";
import { mul, sumAll, zeros } from "./series";
import type { RevenueSchedule } from "./revenueSchedule";

export interface CostLine {
  id: string;
  name: string;
  enabled: boolean;
  category: CostCategory;
  cost: MonthlySeries;
}

export interface CostSchedule {
  byDriver: CostLine[];
  cogs: MonthlySeries;
  opexRnd: MonthlySeries;
  opexSm: MonthlySeries;
  opexGa: MonthlySeries;
  totalOpex: MonthlySeries;
}

/**
 * The revenue (or units) a variable cost follows: the linked streams, or all streams when
 * no link is set. Links to streams that no longer exist are ignored.
 */
export function costBase(driver: ResolvedCost, revenue: RevenueSchedule, months: number) {
  const linked = new Set(driver.linkedStreamIds);
  const lines = linked.size ? revenue.byDriver.filter((l) => linked.has(l.id)) : null;
  return {
    revenue: lines ? sumAll(lines.map((l) => l.revenue), months) : revenue.total,
    units: lines ? sumAll(lines.map((l) => l.units), months) : revenue.unitsSold,
  };
}

/** Cost for one driver. Disabled drivers produce zeros. */
export function driverCost(driver: ResolvedCost, revenue: RevenueSchedule, months: number): MonthlySeries {
  if (!driver.enabled) return zeros(months);
  switch (driver.type) {
    case "fixed_monthly":
      return [...driver.monthlyInputs];
    case "percent_of_revenue":
      return mul(driver.monthlyInputs, costBase(driver, revenue, months).revenue);
    case "per_unit_sold":
      return mul(driver.monthlyInputs, costBase(driver, revenue, months).units);
  }
}

export function buildCostSchedule(drivers: ResolvedCost[], revenue: RevenueSchedule, months: number): CostSchedule {
  const byDriver: CostLine[] = drivers.map((d) => ({
    id: d.id,
    name: d.name,
    enabled: d.enabled,
    category: d.category,
    cost: driverCost(d, revenue, months),
  }));
  const sumCategory = (c: CostCategory) => sumAll(byDriver.filter((l) => l.category === c).map((l) => l.cost), months);

  const opexRnd = sumCategory("opex_rnd");
  const opexSm = sumCategory("opex_sm");
  const opexGa = sumCategory("opex_ga");
  return { byDriver, cogs: sumCategory("cogs"), opexRnd, opexSm, opexGa, totalOpex: sumAll([opexRnd, opexSm, opexGa], months) };
}
