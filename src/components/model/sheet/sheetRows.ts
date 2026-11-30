import {
  COST_CATEGORY_LABELS, COST_INPUT, COST_TYPE_LABELS, DIRECT_INPUT, DIRECT_KIND_LABELS, OFFERING_LABELS, REVENUE_TYPE_LABELS, revenueFields,
} from "@/components/studio/labels";
import { overriddenMonths } from "@/engine/rules";
import type { CalculatedModel } from "@/engine/types";
import { describeRule, type Translator } from "@/lib/ruleText";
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
  | { kind: "output"; key: string; label: string; values: number[]; strong: boolean; muted: boolean; count?: boolean };

export function buildSheetRows(state: ModelState, calc: CalculatedModel, symbol: string, t: Translator = (x) => x): SheetRow[] {
  const rows: SheetRow[] = [{ kind: "section", key: "s-rev", label: t("Revenue drivers & direct costs") }];
  const unitName = (id: string) => state.businessUnits.find((u) => u.id === id)?.name ?? "—";
  const input = (key: string, label: string, rule: Rule, unit: InputUnit, values: number[], target: RuleTarget, muted: boolean): SheetRow => ({
    kind: "input", key, label, rule: describeRule(rule, (v) => formatUnitValue(v, unit, symbol), t), unit, values,
    overridden: overriddenMonths(rule), target, muted,
  });
  const out = (key: string, label: string, values: number[], strong = false, muted = false, count = false): SheetRow =>
    ({ kind: "output", key, label, values, strong, muted, count });

  for (const d of state.revenueDrivers) {
    const resolved = calc.inputs.revenueDrivers.find((r) => r.id === d.id)!;
    const line = calc.schedules.revenue.byDriver.find((r) => r.id === d.id)!;
    const muted = !d.enabled;
    rows.push({ kind: "group", key: `g-${d.id}`, label: d.name,
      sub: `${d.deployments.map((x) => unitName(x.unitId)).join(", ")} · ${t(OFFERING_LABELS[d.offering])} · ${t(REVENUE_TYPE_LABELS[d.type])}${d.growthMode === "ramp" ? ` · ${t("Ramp-up to maturity")}` : ""}${muted ? ` · ${t("off")}` : ""}`, muted });
    for (const f of revenueFields(d.type, d.offering)) {
      // Ramp-up volumes come from the ramp profile (edited on the driver), shown per unit below.
      if (d.growthMode === "ramp" && f.field !== "price") continue;
      rows.push(input(`i-${d.id}-${f.field}`, t(f.label), d[f.field], f.unit, resolved[f.series], { kind: "revenue", id: d.id, field: f.field }, muted));
    }
    if (d.growthMode === "ramp" || d.deployments.length > 1) {
      for (const u of line.byUnit) {
        const v = d.type === "monthly_direct" ? u.revenue : u.units;
        rows.push(out(`q-${d.id}-${u.unitId}`, `= ${unitName(u.unitId)}`, v, false, muted, d.type !== "monthly_direct"));
      }
    }
    rows.push(out(`o-${d.id}`, `= ${t("Revenue")}`, line.revenue, false, muted));
    for (const c of d.directCosts) {
      const r = resolved.directCosts.find((x) => x.id === c.id)!;
      const spec = DIRECT_INPUT[c.kind];
      const extra = c.kind === "labor" ? ` · ${t("{n} min per unit", { n: c.minutesPerUnit })}` : "";
      rows.push(input(`i-${d.id}-${c.id}`, `${c.name} — ${t(spec.label)} (${t(DIRECT_KIND_LABELS[c.kind])}${extra})`,
        c.rule, spec.unit, r.monthlyInputs, { kind: "direct", id: d.id, costId: c.id }, muted));
    }
    if (d.directCosts.length) rows.push(out(`o-${d.id}-dc`, `= ${t("Direct costs")}`, line.directCostTotal, false, muted));
  }
  const rs = calc.schedules.revenue;
  rows.push(out("t-rev", "Total Revenue", rs.total, true), out("t-dc", t("Total direct costs"), rs.directCosts, true));

  rows.push({ kind: "section", key: "s-cost", label: t("General costs by cost center") });
  for (const d of state.costDrivers) {
    const resolved = calc.inputs.costDrivers.find((r) => r.id === d.id)!;
    const line = calc.schedules.costs.byDriver.find((r) => r.id === d.id)!;
    const muted = !d.enabled;
    const scope = d.type === "fixed_monthly" ? "" : ` ${t(d.revenueScope === "company" ? "of company revenue" : "of unit revenue")}`;
    rows.push({ kind: "group", key: `g-${d.id}`, label: d.name,
      sub: `${unitName(d.unitId)} · ${t(COST_CATEGORY_LABELS[d.category])} · ${t(COST_TYPE_LABELS[d.type])}${scope}${muted ? ` · ${t("off")}` : ""}`, muted });
    rows.push(input(`i-${d.id}`, t(COST_INPUT[d.type].label), d.rule, COST_INPUT[d.type].unit, resolved.monthlyInputs, { kind: "cost", id: d.id }, muted));
    rows.push(out(`o-${d.id}`, `= ${t("Cost")}`, line.cost, false, muted));
  }

  rows.push({ kind: "section", key: "s-pay", label: t("Payroll") });
  for (const p of state.payroll) {
    const line = calc.schedules.payroll.byRole.find((r) => r.id === p.id)!;
    const resolved = calc.inputs.payroll.find((r) => r.id === p.id)!;
    const muted = !p.enabled;
    rows.push({ kind: "group", key: `g-${p.id}`, label: p.title,
      sub: `${unitName(p.unitId)} · ${t(COST_CATEGORY_LABELS[p.category])} · ${symbol}${p.monthlySalary.toLocaleString("en-US")}${t("/month")}${muted ? ` · ${t("off")}` : ""}`, muted });
    rows.push(input(`i-${p.id}`, t("Headcount"), p.headcount, "count", resolved.headcount, { kind: "headcount", id: p.id }, muted));
    rows.push(out(`o-${p.id}`, `= ${t("Cost incl. employer costs")}`, line.cost, false, muted));
  }

  const is = calc.incomeStatement;
  rows.push(
    out("t-pay", t("Total payroll"), calc.schedules.payroll.total, true),
    out("t-cogs", "Total Cost of Sales", is.cogs, true),
    out("t-opex", "Total Operating Expenses", is.totalOpex, true),
    out("t-ebitda", "EBITDA", is.ebitda, true),
  );
  return rows;
}
