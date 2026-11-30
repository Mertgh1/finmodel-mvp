import type { MonthlySeries } from "@/types/model";
import { add, ratio, sub, sumAll, zeros } from "./series";
import type { CalculatedModel } from "./types";

/**
 * P&L by business unit (cost center). Each unit carries the revenue of its drivers, their
 * direct costs, and the general costs and payroll assigned to it. The central unit holds
 * shared costs; with allocation "revenue_share" those are spread over the other units in
 * proportion to their revenue each month.
 */

export interface UnitPnl {
  id: string;
  name: string;
  central: boolean;
  revenue: MonthlySeries;
  directCosts: MonthlySeries;
  grossProfit: MonthlySeries;
  generalCosts: MonthlySeries;
  payroll: MonthlySeries;
  /** Gross profit − the unit's own general costs and payroll. */
  contribution: MonthlySeries;
  /** Share of central costs carried by this unit (0 for the central unit, or without allocation). */
  allocatedCentral: MonthlySeries;
  /** Contribution − allocated central costs (for the central unit: −its unallocated costs). */
  ebitda: MonthlySeries;
}

export function buildUnitPnl(calc: CalculatedModel): UnitPnl[] {
  const { inputs, schedules } = calc;
  const months = calc.months.length;
  const inUnit = <T extends { unitId: string }>(list: T[], id: string) => list.filter((x) => x.unitId === id);

  const base = inputs.businessUnits.map((u) => {
    const slices = schedules.revenue.byDriver.flatMap((d) => d.byUnit.filter((x) => x.unitId === u.id));
    const revenue = sumAll(slices.map((x) => x.revenue), months);
    const directCosts = sumAll(slices.map((x) => x.directCost), months);
    const generalCosts = sumAll(inUnit(schedules.costs.byDriver, u.id).map((c) => c.cost), months);
    const payroll = sumAll(inUnit(schedules.payroll.byRole, u.id).map((p) => p.cost), months);
    const grossProfit = sub(revenue, directCosts);
    return { ...u, revenue, directCosts, grossProfit, generalCosts, payroll, contribution: sub(grossProfit, add(generalCosts, payroll)) };
  });

  const centralCosts = sumAll(base.filter((u) => u.central).map((u) => add(u.generalCosts, u.payroll)), months);
  const operatingRevenue = sumAll(base.filter((u) => !u.central).map((u) => u.revenue), months);
  const allocate = inputs.config.allocation === "revenue_share";

  return base.map((u) => {
    if (u.central) {
      // Whatever could not be allocated (no revenue that month) stays with the centre.
      const kept = allocate ? centralCosts.map((c, m) => (operatingRevenue[m] === 0 ? c : 0)) : centralCosts;
      return { ...u, allocatedCentral: zeros(months), ebitda: sub(u.contribution.map((v, m) => v + centralCosts[m]), kept) };
    }
    const share = ratio(u.revenue, operatingRevenue);
    const allocatedCentral = allocate ? centralCosts.map((c, m) => c * share[m]) : zeros(months);
    return { ...u, allocatedCentral, ebitda: sub(u.contribution, allocatedCentral) };
  });
}
