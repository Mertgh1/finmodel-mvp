import { seasonMultipliers } from "@/engine/ramp";
import type { RevenueDriver } from "@/types/model";
import { colLetter, sheetPrefix, SHEETS, type SheetName } from "../cellRegistry";
import { unitName, type ExportContext } from "../context";
import { REVENUE_FIELD_LABELS } from "../labels";
import { columnsRow, input, line, text, type Row } from "../layout";

/**
 * Inputs tables for ramp-up drivers (mature level, opening %, months to mature, curve, mature
 * growth, season multipliers) and for where each driver is sold (opening month, size).
 */

export const CURVE_OPTIONS = { fast_then_slow: "Fast then slow", s_curve: "S-curve", linear: "Straight line" } as const;
export const rampKey = (driverId: string) => `in.ramp.${driverId}`;
export const deploymentKey = (driverId: string, unitId: string) => `in.dep.${driverId}.${unitId}`;
export const RAMP_COL = {
  mature: colLetter(2), start: colLetter(3), months: colLetter(4), curve: colLetter(5), growth: colLetter(6),
  season: (m: number) => colLetter(7 + m),
};
export const DEP_COL = { open: colLetter(1), size: colLetter(2) };

const CAL = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Absolute reference to one ramp parameter of a driver. */
export function rampRef(ctx: ExportContext, d: RevenueDriver, col: string, from: SheetName): string {
  return ctx.reg.cell(rampKey(d.id), col, from, true);
}

/** The driver's 12 season multipliers (Jan … Dec) as an absolute range. */
export function seasonRangeOf(ctx: ExportContext, d: RevenueDriver, from: SheetName): string {
  const { row } = ctx.reg.get(rampKey(d.id));
  const range = ["$", RAMP_COL.season(0), "$", row, ":$", RAMP_COL.season(11), "$", row].join("");
  return from === SHEETS.inputs ? range : sheetPrefix(SHEETS.inputs) + range;
}

export function rampRows(ctx: ExportContext): Row[] {
  const ramps = ctx.revenue.filter((d) => d.growthMode === "ramp");
  const rows: Row[] = [columnsRow(["Measure", "Mature level", "Opens at", "Months to mature", "Curve", "Growth once mature", ...CAL.map((c) => `${c} ×`)])];
  if (ramps.length === 0) rows.push(line({ label: "No ramp-up drivers", fmt: "text", italic: true, indent: 1 }));
  for (const d of ramps) {
    const field = REVENUE_FIELD_LABELS[d.type].fields.find((f) => f.rule !== "price")!;
    const mult = seasonMultipliers(d.season);
    rows.push(line({ key: rampKey(d.id), label: d.name, fmt: "number", indent: 1, columns: [
      () => text(field.unit),
      () => input(d.ramp.matureValue, { fmt: field.fmt === "currency2" ? "currency" : field.fmt }),
      () => input(d.ramp.startPct / 100, { fmt: "percent" }),
      () => input(d.ramp.monthsToMature, { fmt: "integer" }),
      () => input(CURVE_OPTIONS[d.ramp.shape], { fmt: "text", options: Object.values(CURVE_OPTIONS) }),
      () => input(d.ramp.matureGrowthPct / 100, { fmt: "percent" }),
      ...mult.map((v) => () => input(v, { fmt: "multiple" })),
    ] }));
  }
  return rows;
}

export function deploymentRows(ctx: ExportContext): Row[] {
  const rows: Row[] = [columnsRow(["Opens M#", "Size"])];
  for (const d of ctx.revenue) {
    for (const x of d.deployments) {
      rows.push(line({ key: deploymentKey(d.id, x.unitId), label: `${d.name} — ${unitName(ctx, x.unitId)}`, fmt: "number", indent: 1,
        columns: [() => input(x.openMonth + 1, { fmt: "integer" }), () => input(x.scalePct / 100, { fmt: "percent" })] }));
    }
  }
  if (ctx.revenue.length === 0) rows.push(line({ label: "No enabled revenue drivers", fmt: "text", italic: true, indent: 1 }));
  return rows;
}
