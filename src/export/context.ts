import { evaluateRule, ruleBase, ruleContext } from "@/engine/rules";
import type { CalculatedModel } from "@/engine/types";
import type {
  Asset, BusinessUnit, CostDriver, DebtItem, DirectCost, ModelState, MonthlySeries, PayrollRole, RevenueDriver, Rule,
} from "@/types/model";
import type { CellRegistry } from "./cellRegistry";
import { DIRECT_COST_LABELS, REVENUE_FIELD_LABELS } from "./labels";
import type { NumberFormat } from "./styles";

/** One growth rule written to the workbook: parameters on Inputs, months on Drivers. */
export interface RuleRef {
  /** Stable id used in registry keys. */
  id: string;
  group: "Revenue drivers" | "Direct costs" | "General costs" | "Headcount";
  /** "Online product sales — Price per unit". */
  label: string;
  /** "$ / unit", "% of revenue"… */
  unit: string;
  fmt: NumberFormat;
  rule: Rule;
  /** Base level before seasonality and overrides. */
  base: MonthlySeries;
  /** Final monthly values (engine result). */
  values: MonthlySeries;
}

/** Everything a sheet builder needs. Only enabled items are exported. */
export interface ExportContext {
  state: ModelState;
  calc: CalculatedModel;
  reg: CellRegistry;
  units: BusinessUnit[];
  revenue: RevenueDriver[];
  costs: CostDriver[];
  payroll: PayrollRole[];
  assets: Asset[];
  debt: DebtItem[];
  rules: RuleRef[];
  /** Phase slots per rule on the Inputs table (room to add phases in Excel). */
  phaseSlots: number;
  /** Horizon in months. */
  months: number;
}

export const ruleId = {
  revenue: (d: RevenueDriver, field: "price" | "volume" | "amount") => `rev.${d.id}.${field}`,
  direct: (d: RevenueDriver, c: DirectCost) => `dc.${d.id}.${c.id}`,
  cost: (c: CostDriver) => `cost.${c.id}`,
  headcount: (p: PayrollRole) => `hc.${p.id}`,
};

const COST_UNIT: Record<CostDriver["type"], [string, NumberFormat]> = {
  fixed_monthly: ["$ / month", "currency"],
  percent_of_revenue: ["% of revenue", "percent"],
};

function collectRules(state: ModelState, months: number): RuleRef[] {
  const ctx = ruleContext(state.config.startDate, months);
  const make = (id: string, group: RuleRef["group"], label: string, unit: string, fmt: NumberFormat, rule: Rule): RuleRef =>
    ({ id, group, label, unit, fmt, rule, base: ruleBase(rule, months), values: evaluateRule(rule, ctx) });
  const out: RuleRef[] = [];
  const drivers = state.revenueDrivers.filter((d) => d.enabled);
  for (const d of drivers) {
    for (const f of REVENUE_FIELD_LABELS[d.type].fields) {
      // Ramp-up drivers have no volume/amount rule: their quantities come from the ramp profile.
      if (d.growthMode === "ramp" && f.rule !== "price") continue;
      out.push(make(ruleId.revenue(d, f.rule), "Revenue drivers", `${d.name} — ${f.label}`, f.unit, f.fmt, d[f.rule]));
    }
  }
  for (const d of drivers) {
    for (const c of d.directCosts) {
      const l = DIRECT_COST_LABELS[c.kind];
      out.push(make(ruleId.direct(d, c), "Direct costs", `${d.name} — ${c.name}`, l.unit, l.fmt, c.rule));
    }
  }
  for (const c of state.costDrivers.filter((x) => x.enabled)) {
    const [unit, fmt] = COST_UNIT[c.type];
    out.push(make(ruleId.cost(c), "General costs", c.name, unit, fmt, c.rule));
  }
  for (const p of state.payroll.filter((x) => x.enabled)) {
    out.push(make(ruleId.headcount(p), "Headcount", `${p.title} — Headcount`, "people", "headcount", p.headcount));
  }
  return out;
}

export function createContext(state: ModelState, calc: CalculatedModel, reg: CellRegistry): ExportContext {
  const months = calc.months.length;
  const rules = collectRules(state, months);
  return {
    state,
    calc,
    reg,
    units: state.businessUnits,
    revenue: state.revenueDrivers.filter((d) => d.enabled),
    costs: state.costDrivers.filter((d) => d.enabled),
    payroll: state.payroll.filter((p) => p.enabled),
    assets: state.assets.filter((i) => i.enabled),
    debt: state.debtItems.filter((i) => i.enabled),
    rules,
    phaseSlots: Math.max(3, ...rules.map((r) => r.rule.phases.length)),
    months,
  };
}

/** Engine line for an item id (the engine keeps disabled items as zero rows). */
export function byId<T extends { id: string }>(items: T[], id: string): T {
  const found = items.find((i) => i.id === id);
  if (!found) throw new Error(`Missing calculated line for ${id}`);
  return found;
}

export const unitName = (ctx: ExportContext, id: string) => ctx.units.find((u) => u.id === id)?.name ?? "—";

/** UTC first-of-month dates for each model month (Excel stores dates as UTC serials). */
export function monthDates(startDate: string, months: number): Date[] {
  const [y, mo] = startDate.split("-").map(Number);
  return Array.from({ length: months }, (_, m) => new Date(Date.UTC(y, mo - 1 + m, 1)));
}

export const subtitle = (state: ModelState, extra = "") =>
  `${state.business.name || "Financial model"} · ${state.config.horizonYears * 12} months from ${state.config.startDate} · ` +
  `${state.config.currency}${extra ? ` · ${extra}` : ""}`;
