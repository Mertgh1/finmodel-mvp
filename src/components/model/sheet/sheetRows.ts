import {
  COST_CATEGORY_LABELS, COST_INPUT, COST_TYPE_LABELS, DIRECT_INPUT, DIRECT_KIND_LABELS, OFFERING_LABELS, REVENUE_TYPE_LABELS, revenueFields,
} from "@/components/studio/labels";
import { overriddenMonths } from "@/engine/rules";
import type { CalculatedModel } from "@/engine/types";
import { describeRule } from "@/lib/ruleText";
import { formatUnitValue, type InputUnit } from "@/lib/units";
import type { RuleTarget } from "@/store/useModelStore";
import type { ModelState, Rule } from "@/types/model";

/**
 * Rows of the Model Sheet: each input rule (editable months) followed by the line it drives.
 * Pure arrangement of engine output for display: no calculation happens here.
 */

export type SheetRow =
  | { kind: "section"; key: string; label: string }
  | { kind: "group"; key: string; label: string; sub: string; muted: boolean }
  | {
      kind: "input"; key: string; label: string; rule: string; unit: InputUnit; values: number[];
      overridden: Set<number>; target: RuleTarget; muted: boolean;
    }
  | { kind: "output"; key: string; label: string; values: number[]; strong: boolean; muted: boolean };

export function buildSheetRows(state: ModelState, calc: CalculatedModel, symbol: string): SheetRow[] {
  const rows: SheetRow[] = [{ kind: "section", key: "s-rev", label: "Revenue drivers & direct costs" }];
  const unitName = (id: string) => state.businessUnits.find((u) => u.id === id)?.name ?? "—";
  const input = (key: string, label: string, rule: Rule, unit: InputUnit, values: number[], target: RuleTarget, muted: boolean): SheetRow => ({
    kind: "input", key, label, rule: describeRule(rule, (v) => formatUnitValue(v, unit, symbol)), unit, values,
    overridden: overriddenMonths(rule), target, muted,
  });
  const out = (key: string, label: string, values: number[], strong = false, muted = false): SheetRow =>
    ({ kind: "output", key, label, values, strong, muted });

  for (const d of state.revenueDrivers) {
    const resolved = calc.inputs.revenueDrivers.find((r) => r.id === d.id)!;
    const line = calc.schedules.revenue.byDriver.find((r) => r.id === d.id)!;
    const muted = !d.enabled;
    rows.push({ kind: "group", key: `g-${d.id}`, label: d.name,
      sub: `${unitName(d.unitId)} · ${OFFERING_LABELS[d.offering]} · ${REVENUE_TYPE_LABELS[d.type]}${muted ? " · off" : ""}`, muted });
    for (const f of revenueFields(d.type, d.offering)) {
      rows.push(input(`i-${d.id}-${f.field}`, f.label, d[f.field], f.unit, resolved[f.series], { kind: "revenue", id: d.id, field: f.field }, muted));
    }
    rows.push(out(`o-${d.id}`, `= Revenue`, line.revenue, false, muted));
    for (const c of d.directCosts) {
      const r = resolved.directCosts.find((x) => x.id === c.id)!;
      const spec = DIRECT_INPUT[c.kind];
      const extra = c.kind === "labor" ? ` · ${c.minutesPerUnit} min per unit` : "";
      rows.push(input(`i-${d.id}-${c.id}`, `${c.name} — ${spec.label.toLowerCase()} (${DIRECT_KIND_LABELS[c.kind].toLowerCase()}${extra})`,
        c.rule, spec.unit, r.monthlyInputs, { kind: "direct", id: d.id, costId: c.id }, muted));
    }
    if (d.directCosts.length) rows.push(out(`o-${d.id}-dc`, "= Direct costs", line.directCostTotal, false, muted));
  }
  const rs = calc.schedules.revenue;
  rows.push(out("t-rev", "Total revenue", rs.total, true), out("t-dc", "Total direct costs", rs.directCosts, true));

  rows.push({ kind: "section", key: "s-cost", label: "General costs by cost center" });
  for (const d of state.costDrivers) {
    const resolved = calc.inputs.costDrivers.find((r) => r.id === d.id)!;
    const line = calc.schedules.costs.byDriver.find((r) => r.id === d.id)!;
    const muted = !d.enabled;
    const scope = d.type === "fixed_monthly" ? "" : ` of ${d.revenueScope === "company" ? "company" : "unit"} revenue`;
    rows.push({ kind: "group", key: `g-${d.id}`, label: d.name,
      sub: `${unitName(d.unitId)} · ${COST_CATEGORY_LABELS[d.category]} · ${COST_TYPE_LABELS[d.type]}${scope}${muted ? " · off" : ""}`, muted });
    rows.push(input(`i-${d.id}`, COST_INPUT[d.type].label, d.rule, COST_INPUT[d.type].unit, resolved.monthlyInputs, { kind: "cost", id: d.id }, muted));
    rows.push(out(`o-${d.id}`, "= Cost", line.cost, false, muted));
  }

  rows.push({ kind: "section", key: "s-pay", label: "Payroll" });
  for (const p of state.payroll) {
    const line = calc.schedules.payroll.byRole.find((r) => r.id === p.id)!;
    const resolved = calc.inputs.payroll.find((r) => r.id === p.id)!;
    const muted = !p.enabled;
    rows.push({ kind: "group", key: `g-${p.id}`, label: p.title,
      sub: `${unitName(p.unitId)} · ${COST_CATEGORY_LABELS[p.category]} · ${symbol}${p.monthlySalary.toLocaleString("en-US")}/month${muted ? " · off" : ""}`, muted });
    rows.push(input(`i-${p.id}`, "Headcount", p.headcount, "count", resolved.headcount, { kind: "headcount", id: p.id }, muted));
    rows.push(out(`o-${p.id}`, "= Cost incl. employer costs", line.cost, false, muted));
  }

  const is = calc.incomeStatement;
  rows.push(
    out("t-pay", "Total payroll", calc.schedules.payroll.total, true),
    out("t-cogs", "Total cost of sales", is.cogs, true),
    out("t-opex", "Total operating expenses", is.totalOpex, true),
    out("t-ebitda", "EBITDA", is.ebitda, true),
  );
  return rows;
}
