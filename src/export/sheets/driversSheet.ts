import { GRID, monthCol, SHEETS } from "../cellRegistry";
import { subtitle, type ExportContext, type RuleRef } from "../context";
import { BASIS_OPTIONS } from "../labels";
import { blank, formula, input, line, section, subheader, type Row, type SheetPlan } from "../layout";
import { RULE_COL, ruleParam, seasonRange } from "./ruleInputs";

const S = SHEETS.drivers;

export const driverKey = (id: string) => `drv.${id}`;
export const baseKey = (id: string) => `drv.base.${id}`;
export const overrideKey = (id: string) => `ov.${id}`;

/**
 * Base level of a rule in month m, mirroring engine/rules.ts ruleBase():
 *   0 outside [start, end] · start value in the start month · otherwise the previous month
 *   grown by the phase in force (or reset to that phase's new level in its first month).
 */
function baseFormula(ctx: ExportContext, r: RuleRef, m: number): string {
  const P = (col: string) => ruleParam(ctx, r.id, col, S);
  const mm = `${monthCol(m)}$${GRID.monthNumberRow}`;
  const start = P(RULE_COL.start);
  const end = P(RULE_COL.end);
  const prev = m === 0 ? "0" : `${monthCol(m - 1)}${ctx.reg.get(baseKey(r.id)).row}`;
  let grown = prev;
  for (let k = 0; k < ctx.phaseSlots; k++) {
    const from = P(RULE_COL.phase(k, "from"));
    const g = P(RULE_COL.phase(k, "growth"));
    const basis = P(RULE_COL.phase(k, "basis"));
    const reset = P(RULE_COL.phase(k, "reset"));
    const factor = `IF(${basis}="${BASIS_OPTIONS.monthly}",1+${g},IF(${basis}="${BASIS_OPTIONS.annual_smooth}",(1+${g})^(1/12),` +
      `IF(MOD(${mm}-${start},12)=0,1+${g},1)))`;
    const phase = `IF(AND(${mm}=${from},${reset}<>""),${reset},${prev}*${factor})`;
    grown = `IF(AND(${from}<>"",${mm}>=${from}),${phase},${grown})`;
  }
  return `IF(OR(${mm}<${start},AND(${end}<>"",${mm}>${end})),0,IF(${mm}=${start},${P(RULE_COL.value)},${grown}))`;
}

/** Final value: a typed override wins, else base × the calendar month's seasonality. */
function finalFormula(ctx: ExportContext, r: RuleRef, m: number): string {
  const ov = ctx.reg.month(overrideKey(r.id), m, S);
  const base = `${monthCol(m)}${ctx.reg.get(baseKey(r.id)).row}`;
  return `IF(${ov}<>"",${ov},${base}*INDEX(${seasonRange(ctx, r.id, S)},MONTH(${monthCol(m)}$${GRID.dateRow})))`;
}

export function driversSheet(ctx: ExportContext): SheetPlan {
  const rows: Row[] = [];
  let group = "";
  for (const r of ctx.rules) {
    if (r.group !== group) rows.push(...(group ? [blank()] : []), section((group = r.group).toUpperCase()));
    rows.push(line({
      key: driverKey(r.id), label: r.label, fmt: r.fmt, indent: 1, basis: () => ({ text: r.unit }),
      month: (m) => formula(finalFormula(ctx, r, m), r.values[m]),
    }));
  }
  rows.push(blank(), section("RULE ENGINE — base level before seasonality and overrides"),
    subheader("Calculated from the growth-rule table on Inputs; no need to edit"));
  for (const r of ctx.rules) {
    rows.push(line({
      key: baseKey(r.id), label: r.label, fmt: r.fmt, indent: 1, italic: true, basis: () => ({ text: r.unit }),
      month: (m) => formula(baseFormula(ctx, r, m), r.base[m]),
    }));
  }
  return {
    name: S,
    title: "Drivers — growth rules month by month",
    subtitle: subtitle(ctx.state, "Edit the rules on Inputs or type single months on Overrides"),
    layout: "monthly",
    headers: ["Unit"],
    rows,
  };
}

export function overridesSheet(ctx: ExportContext): SheetPlan {
  const rows: Row[] = [];
  let group = "";
  for (const r of ctx.rules) {
    if (r.group !== group) rows.push(...(group ? [blank()] : []), section((group = r.group).toUpperCase()));
    const typed = new Map(r.rule.overrides.map((o) => [o.month, o.value]));
    rows.push(line({
      key: overrideKey(r.id), label: r.label, fmt: r.fmt, indent: 1, basis: () => ({ text: r.unit }),
      month: (m) => input(typed.get(m) ?? null),
    }));
  }
  if (ctx.rules.length === 0) rows.push(line({ label: "No rules (nothing enabled)", fmt: "text", italic: true }));
  return {
    name: SHEETS.overrides,
    title: "Overrides — manual values for single months",
    subtitle: subtitle(ctx.state, "Type a number in any month to replace the rule there; clear it to go back to the rule"),
    layout: "monthly",
    headers: ["Unit"],
    rows,
  };
}
