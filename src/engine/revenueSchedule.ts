import type { MonthlySeries, ResolvedDirectCost, ResolvedRevenue } from "@/types/model";
import { mul, scale, sumAll, zeros } from "./series";

export interface DirectCostLine {
  id: string;
  name: string;
  kind: ResolvedDirectCost["kind"];
  cost: MonthlySeries;
}

export interface RevenueLine {
  id: string;
  name: string;
  enabled: boolean;
  unitId: string;
  revenue: MonthlySeries;
  /** Units, sessions or customers each month (zeros for monthly-amount drivers). */
  units: MonthlySeries;
  directCosts: DirectCostLine[];
  directCostTotal: MonthlySeries;
  /** Revenue − direct costs. */
  grossProfit: MonthlySeries;
}

export interface RevenueSchedule {
  byDriver: RevenueLine[];
  total: MonthlySeries;
  unitsSold: MonthlySeries;
  /** All drivers' direct costs (the core of COGS). */
  directCosts: MonthlySeries;
}

/** Revenue for one driver. Disabled drivers produce zeros. */
export function driverRevenue(driver: ResolvedRevenue, months: number): MonthlySeries {
  if (!driver.enabled) return zeros(months);
  switch (driver.type) {
    case "unit_price_volume": // price × units / sessions
    case "recurring_mrr": // fee per customer × active customers
      return mul(driver.pricePerUnit, driver.volume);
    case "monthly_direct":
      return [...driver.monthlyAmount];
  }
}

/** One direct cost component of a driver, in currency per month. */
export function directCost(c: ResolvedDirectCost, revenue: MonthlySeries, units: MonthlySeries): MonthlySeries {
  switch (c.kind) {
    case "per_unit": // product cost, handling, consumables per unit
      return mul(c.monthlyInputs, units);
    case "percent_of_revenue": // commission, card fees
      return mul(c.monthlyInputs, revenue);
    case "labor": // minutes per unit × hourly rate
      return scale(mul(c.monthlyInputs, units), c.minutesPerUnit / 60);
    case "fixed_monthly": // maintenance, licences dedicated to this driver
      return [...c.monthlyInputs];
  }
}

export function buildRevenueSchedule(drivers: ResolvedRevenue[], months: number): RevenueSchedule {
  const byDriver = drivers.map((d): RevenueLine => {
    const revenue = driverRevenue(d, months);
    const units = d.enabled && d.type !== "monthly_direct" ? [...d.volume] : zeros(months);
    const directCosts = d.directCosts.map((c) => ({
      id: c.id, name: c.name, kind: c.kind, cost: d.enabled ? directCost(c, revenue, units) : zeros(months),
    }));
    const directCostTotal = sumAll(directCosts.map((c) => c.cost), months);
    return {
      id: d.id, name: d.name, enabled: d.enabled, unitId: d.unitId, revenue, units, directCosts, directCostTotal,
      grossProfit: revenue.map((v, m) => v - directCostTotal[m]),
    };
  });
  return {
    byDriver,
    total: sumAll(byDriver.map((l) => l.revenue), months),
    unitsSold: sumAll(byDriver.map((l) => l.units), months),
    directCosts: sumAll(byDriver.map((l) => l.directCostTotal), months),
  };
}
