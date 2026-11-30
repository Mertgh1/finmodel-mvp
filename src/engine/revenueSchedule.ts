import type { MonthlySeries, ResolvedDeployment, ResolvedDirectCost, ResolvedRevenue } from "@/types/model";
import { add, mul, scale, sumAll, zeros } from "./series";

export interface DirectCostLine {
  id: string;
  name: string;
  kind: ResolvedDirectCost["kind"];
  cost: MonthlySeries;
}

/** One business unit's share of a driver. */
export interface UnitSlice {
  unitId: string;
  revenue: MonthlySeries;
  units: MonthlySeries;
  directCost: MonthlySeries;
}

export interface RevenueLine {
  id: string;
  name: string;
  enabled: boolean;
  revenue: MonthlySeries;
  /** Units, sessions or customers each month (zeros for monthly-amount drivers). */
  units: MonthlySeries;
  directCosts: DirectCostLine[];
  directCostTotal: MonthlySeries;
  /** Revenue − direct costs. */
  grossProfit: MonthlySeries;
  /** Revenue, units and direct costs by business unit (one per unit selling the driver). */
  byUnit: UnitSlice[];
}

export interface RevenueSchedule {
  byDriver: RevenueLine[];
  total: MonthlySeries;
  unitsSold: MonthlySeries;
  /** All drivers' direct costs (the core of COGS). */
  directCosts: MonthlySeries;
}

/** Revenue of one unit's quantity under a driver's pricing. */
function sliceRevenue(driver: ResolvedRevenue, quantity: MonthlySeries): MonthlySeries {
  return driver.type === "monthly_direct" ? [...quantity] : mul(driver.pricePerUnit, quantity);
}

/** One direct cost component for one unit, in currency per month. */
export function directCost(c: ResolvedDirectCost, revenue: MonthlySeries, units: MonthlySeries, open: MonthlySeries): MonthlySeries {
  switch (c.kind) {
    case "per_unit": // product cost, handling, consumables per unit
      return mul(c.monthlyInputs, units);
    case "percent_of_revenue": // commission, card fees
      return mul(c.monthlyInputs, revenue);
    case "labor": // minutes per unit × hourly rate
      return scale(mul(c.monthlyInputs, units), c.minutesPerUnit / 60);
    case "fixed_monthly": // maintenance, licences: once per open unit
      return mul(c.monthlyInputs, open);
  }
}

function slices(d: ResolvedRevenue, months: number) {
  return d.deployments.map((x: ResolvedDeployment) => {
    const revenue = d.enabled ? sliceRevenue(d, x.quantity) : zeros(months);
    const units = d.enabled && d.type !== "monthly_direct" ? [...x.quantity] : zeros(months);
    const costs = d.directCosts.map((c) => (d.enabled ? directCost(c, revenue, units, x.open) : zeros(months)));
    return { unitId: x.unitId, revenue, units, costs };
  });
}

export function buildRevenueSchedule(drivers: ResolvedRevenue[], months: number): RevenueSchedule {
  const byDriver = drivers.map((d): RevenueLine => {
    const parts = slices(d, months);
    const revenue = sumAll(parts.map((p) => p.revenue), months);
    const units = sumAll(parts.map((p) => p.units), months);
    const directCosts = d.directCosts.map((c, i) => ({
      id: c.id, name: c.name, kind: c.kind, cost: sumAll(parts.map((p) => p.costs[i]), months),
    }));
    const directCostTotal = sumAll(directCosts.map((c) => c.cost), months);
    return {
      id: d.id, name: d.name, enabled: d.enabled, revenue, units, directCosts, directCostTotal,
      grossProfit: revenue.map((v, m) => v - directCostTotal[m]),
      byUnit: parts.map((p) => ({ unitId: p.unitId, revenue: p.revenue, units: p.units, directCost: add(zeros(months), ...p.costs) })),
    };
  });
  return {
    byDriver,
    total: sumAll(byDriver.map((l) => l.revenue), months),
    unitsSold: sumAll(byDriver.map((l) => l.units), months),
    directCosts: sumAll(byDriver.map((l) => l.directCostTotal), months),
  };
}
