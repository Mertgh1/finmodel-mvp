import type { CostCategory, CostDriver, MonthlySeries } from "@/types/model";
import { mul, sumAll, zeros } from "./series";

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

/** Cost for one driver given the revenue and units-sold bases. Disabled → zeros. */
export function driverCost(
  driver: CostDriver,
  totalRevenue: MonthlySeries,
  unitsSold: MonthlySeries,
): MonthlySeries {
  if (!driver.enabled) return zeros();
  switch (driver.type) {
    case "fixed_monthly":
      return [...driver.monthlyInputs];
    case "percent_of_revenue":
      return mul(driver.monthlyInputs, totalRevenue);
    case "per_unit_sold":
      return mul(driver.monthlyInputs, unitsSold);
  }
}

export function buildCostSchedule(
  drivers: CostDriver[],
  totalRevenue: MonthlySeries,
  unitsSold: MonthlySeries,
): CostSchedule {
  const byDriver: CostLine[] = drivers.map((d) => ({
    id: d.id,
    name: d.name,
    enabled: d.enabled,
    category: d.category,
    cost: driverCost(d, totalRevenue, unitsSold),
  }));
  const sumCategory = (c: CostCategory) =>
    sumAll(byDriver.filter((l) => l.category === c).map((l) => l.cost));

  const opexRnd = sumCategory("opex_rnd");
  const opexSm = sumCategory("opex_sm");
  const opexGa = sumCategory("opex_ga");
  return {
    byDriver,
    cogs: sumCategory("cogs"),
    opexRnd,
    opexSm,
    opexGa,
    totalOpex: sumAll([opexRnd, opexSm, opexGa]),
  };
}
