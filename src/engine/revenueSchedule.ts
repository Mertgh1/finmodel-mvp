import type { MonthlySeries, ResolvedRevenue } from "@/types/model";
import { mul, sumAll, zeros } from "./series";

export interface RevenueLine {
  id: string;
  name: string;
  enabled: boolean;
  revenue: MonthlySeries;
  /** Units sold (price × volume streams only; zeros otherwise). */
  units: MonthlySeries;
}

export interface RevenueSchedule {
  byDriver: RevenueLine[];
  total: MonthlySeries;
  /** Units sold across enabled unit_price_volume drivers (base for unlinked per-unit costs). */
  unitsSold: MonthlySeries;
}

/** Revenue for one stream. Disabled streams produce zeros. */
export function driverRevenue(driver: ResolvedRevenue, months: number): MonthlySeries {
  if (!driver.enabled) return zeros(months);
  switch (driver.type) {
    case "unit_price_volume": // price × units sold
    case "recurring_mrr": // revenue per customer × active customers
      return mul(driver.pricePerUnit, driver.volume);
    case "monthly_direct":
      return [...driver.monthlyAmount];
  }
}

export function buildRevenueSchedule(drivers: ResolvedRevenue[], months: number): RevenueSchedule {
  const byDriver = drivers.map((d) => ({
    id: d.id,
    name: d.name,
    enabled: d.enabled,
    revenue: driverRevenue(d, months),
    units: d.enabled && d.type === "unit_price_volume" ? [...d.volume] : zeros(months),
  }));
  return {
    byDriver,
    total: sumAll(byDriver.map((l) => l.revenue), months),
    unitsSold: sumAll(byDriver.map((l) => l.units), months),
  };
}
