import { COST_CATEGORY_LABELS, COST_INPUT, COST_TYPE_LABELS, REVENUE_FIELDS, REVENUE_TYPE_LABELS } from "@/components/studio/labels";
import { overriddenMonths } from "@/engine/rules";
import type { CalculatedModel } from "@/engine/types";
import { describeRule } from "@/lib/ruleText";
import { formatUnitValue, type InputUnit } from "@/lib/units";
import type { RuleTarget } from "@/store/useModelStore";
import type { ModelState } from "@/types/model";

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
  const rows: SheetRow[] = [{ kind: "section", key: "s-rev", label: "Revenue streams" }];
  const text = (unit: InputUnit) => (v: number) => formatUnitValue(v, unit, symbol);
  const streamName = (id: string) => state.revenueDrivers.find((d) => d.id === id)?.name ?? "removed stream";

  for (const d of state.revenueDrivers) {
    const resolved = calc.inputs.revenueDrivers.find((r) => r.id === d.id)!;
    const line = calc.schedules.revenue.byDriver.find((r) => r.id === d.id)!;
    const muted = !d.enabled;
    rows.push({ kind: "group", key: `g-${d.id}`, label: d.name, sub: REVENUE_TYPE_LABELS[d.type] + (muted ? " · off" : ""), muted });
    for (const f of REVENUE_FIELDS[d.type]) {
      rows.push({
        kind: "input", key: `i-${d.id}-${f.field}`, label: f.label, rule: describeRule(d[f.field], text(f.unit)),
        unit: f.unit, values: resolved[f.series], overridden: overriddenMonths(d[f.field]),
        target: { kind: "revenue", id: d.id, field: f.field }, muted,
      });
    }
    rows.push({ kind: "output", key: `o-${d.id}`, label: `= ${d.name} revenue`, values: line.revenue, strong: false, muted });
  }
  rows.push({ kind: "output", key: "t-rev", label: "Total revenue", values: calc.incomeStatement.totalRevenue, strong: true, muted: false });

  rows.push({ kind: "section", key: "s-cost", label: "Costs" });
  for (const d of state.costDrivers) {
    const resolved = calc.inputs.costDrivers.find((r) => r.id === d.id)!;
    const line = calc.schedules.costs.byDriver.find((r) => r.id === d.id)!;
    const muted = !d.enabled;
    const follows = d.type === "fixed_monthly" ? ""
      : ` · of ${d.linkedStreamIds.length ? d.linkedStreamIds.map(streamName).join(" + ") : "all revenue"}`;
    const unit = COST_INPUT[d.type].unit;
    rows.push({
      kind: "group", key: `g-${d.id}`, label: d.name,
      sub: `${COST_CATEGORY_LABELS[d.category]} · ${COST_TYPE_LABELS[d.type]}${follows}${muted ? " · off" : ""}`, muted,
    });
    rows.push({
      kind: "input", key: `i-${d.id}`, label: COST_INPUT[d.type].label, rule: describeRule(d.rule, text(unit)), unit,
      values: resolved.monthlyInputs, overridden: overriddenMonths(d.rule), target: { kind: "cost", id: d.id }, muted,
    });
    rows.push({ kind: "output", key: `o-${d.id}`, label: `= ${d.name} cost`, values: line.cost, strong: false, muted });
  }
  const is = calc.incomeStatement;
  rows.push(
    { kind: "output", key: "t-cogs", label: "Total COGS", values: is.cogs, strong: true, muted: false },
    { kind: "output", key: "t-opex", label: "Total operating expenses", values: is.totalOpex, strong: true, muted: false },
    { kind: "output", key: "t-ebitda", label: "EBITDA", values: is.ebitda, strong: true, muted: false },
  );
  return rows;
}
