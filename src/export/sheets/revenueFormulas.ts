import type { Deployment, DirectCost, RevenueDriver } from "@/types/model";
import { GRID, monthCol, SHEETS } from "../cellRegistry";
import { ruleId, type ExportContext } from "../context";
import { driverKey } from "./driversSheet";
import { configRef, inputKey } from "./inputsSheet";
import { CURVE_OPTIONS, DEP_COL, deploymentKey, RAMP_COL, rampRef, seasonRangeOf } from "./rampInputs";

/**
 * Formula builders for the Revenue_COGS sheet, mirroring engine/ramp.ts and
 * engine/revenueSchedule.ts: each unit's quantity, its revenue and its direct costs.
 */

const S = SHEETS.revenue;
const mm = (m: number) => `${monthCol(m)}$${GRID.monthNumberRow}`;
const date = (m: number) => `${monthCol(m)}$${GRID.dateRow}`;

export const depRef = (ctx: ExportContext, d: RevenueDriver, x: Deployment, col: string) =>
  ctx.reg.cell(deploymentKey(d.id, x.unitId), col, S, true);

/** 1 from the unit's opening month on. */
export const openFlag = (ctx: ExportContext, d: RevenueDriver, x: Deployment, m: number) =>
  `IF(${mm(m)}>=${depRef(ctx, d, x, DEP_COL.open)},1,0)`;

/** Quantity sold by one unit in month m: units, customers, or revenue for monthly amounts. */
export function quantityFormula(ctx: ExportContext, d: RevenueDriver, x: Deployment, m: number): string {
  const open = depRef(ctx, d, x, DEP_COL.open);
  const size = depRef(ctx, d, x, DEP_COL.size);
  if (d.growthMode === "rule") {
    const field = d.type === "monthly_direct" ? "amount" : "volume";
    return `IF(${mm(m)}>=${open},${ctx.reg.month(driverKey(ruleId.revenue(d, field)), m, S)}*${size},0)`;
  }
  const R = (col: string) => rampRef(ctx, d, col, S);
  const [mature, start, months, curve, growth] =
    [RAMP_COL.mature, RAMP_COL.start, RAMP_COL.months, RAMP_COL.curve, RAMP_COL.growth].map(R);
  const age = `(${mm(m)}-${open})`;
  const x01 = `(${age}/${months})`;
  const shape = `IF(${curve}="${CURVE_OPTIONS.fast_then_slow}",1-(1-${x01})^2,IF(${curve}="${CURVE_OPTIONS.s_curve}",${x01}^2*(3-2*${x01}),${x01}))`;
  const level = `IF(OR(${months}=0,${age}>=${months}),1,${start}+(1-${start})*${shape})`;
  const grow = `IF(${age}>${months},(1+${growth})^((${age}-${months})/12),1)`;
  const season = `INDEX(${seasonRangeOf(ctx, d, S)},MONTH(${date(m)}))`;
  return `IF(${mm(m)}<${open},0,${mature}*${size}*${level}*${grow}*${season})`;
}

/** One direct cost's amount given references to units, revenue and the open flag/count. */
export function directTerm(ctx: ExportContext, d: RevenueDriver, c: DirectCost, m: number, units: string, revenue: string, open: string): string {
  const rate = ctx.reg.month(driverKey(ruleId.direct(d, c)), m, S);
  switch (c.kind) {
    case "per_unit": return units === "0" ? "0" : `${rate}*${units}`;
    case "percent_of_revenue": return `${rate}*${revenue}`;
    case "labor": return units === "0" ? "0" : `${rate}*${units}*${configRef(ctx, inputKey.minutes(d.id, c.id), S)}/60`;
    case "fixed_monthly": return `${rate}*${open}`;
  }
}
