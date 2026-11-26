import type { MonthlySeries, RevenueDriver } from "@/types/model";
import { mul, sumAll, zeros } from "./series";

export interface RevenueLine {
  id: string;
  name: string;
  enabled: boolean;
  revenue: MonthlySeries;
}

export interface RevenueSchedule {
  byDriver: RevenueLine[];
  total: MonthlySeries;
  /** Units sold across enabled unit_price_volume drivers (base for per_unit_sold costs). */
  unitsSold: MonthlySeries;
}

/** Revenue for one driver. Disabled drivers produce zeros. */
export function driverRevenue(driver: RevenueDriver): MonthlySeries {
  if (!driver.enabled) return zeros();
  switch (driver.type) {
    case "unit_price_volume": // price × units sold
    case "recurring_mrr": // revenue per customer × active customers
      return mul(driver.pricePerUnit, driver.volume);
    case "monthly_direct":
      return [...driver.monthlyAmount];
  }
}

export function buildRevenueSchedule(drivers: RevenueDriver[]): RevenueSchedule {
  const byDriver = drivers.map((d) => ({
    id: d.id,
    name: d.name,
    enabled: d.enabled,
    revenue: driverRevenue(d),
  }));
  const unitsSold = sumAll(
    drivers.filter((d) => d.enabled && d.type === "unit_price_volume").map((d) => d.volume),
  );
  return { byDriver, total: sumAll(byDriver.map((l) => l.revenue)), unitsSold };
}
