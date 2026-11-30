import type { ModelState } from "@/types/model";
import { calculateModel } from "./calculateModel";
import { computeInsights } from "./insights";
import { scaleGrowth, scaleRule } from "./scenarios";

/**
 * One-at-a-time sensitivity: move each input down and up by a fixed step, recalculate the
 * whole model, and rank inputs by how far they move the chosen result (a tornado).
 */

export type SensitivityMetric = "endingCash" | "minCash" | "totalEbitda" | "totalNetIncome";

export const SENSITIVITY_METRICS: { id: SensitivityMetric; label: string }[] = [
  { id: "endingCash", label: "Cash at end of plan" },
  { id: "minCash", label: "Lowest cash point" },
  { id: "totalEbitda", label: "Total EBITDA" },
  { id: "totalNetIncome", label: "Total net income" },
];

export interface SensitivityItem {
  key: string;
  label: string;
  /** What was moved, e.g. "±10%". */
  step: string;
  /** Result with the input moved down / up. */
  low: number;
  high: number;
  /** |high − low|: how much this input matters. */
  swing: number;
}

export interface SensitivityResult {
  metric: SensitivityMetric;
  base: number;
  items: SensitivityItem[];
}

const LEVEL = 0.1;
const GROWTH = 0.2;
const DSO_DAYS = 15;
const CAPEX = 0.2;

type Tweak = { key: string; label: string; step: string; apply: (s: ModelState, sign: 1 | -1) => ModelState };

function tweaks(state: ModelState): Tweak[] {
  const out: Tweak[] = [];
  const mapRevenue = (s: ModelState, id: string, f: (d: ModelState["revenueDrivers"][number]) => ModelState["revenueDrivers"][number]) =>
    ({ ...s, revenueDrivers: s.revenueDrivers.map((d) => (d.id === id ? f(d) : d)) });

  for (const d of state.revenueDrivers.filter((x) => x.enabled)) {
    const direct = d.type === "monthly_direct";
    out.push({
      key: `vol-${d.id}`, label: `${d.name}: ${direct ? "revenue level" : "volume"}`, step: "±10%",
      apply: (s, k) => mapRevenue(s, d.id, (x) => (x.growthMode === "ramp"
        ? { ...x, ramp: { ...x.ramp, matureValue: x.ramp.matureValue * (1 + k * LEVEL) } }
        : direct
          ? { ...x, amount: scaleRule(x.amount, 1 + k * LEVEL) }
          : { ...x, volume: scaleRule(x.volume, 1 + k * LEVEL) })),
    });
    if (!direct) {
      out.push({
        key: `price-${d.id}`, label: `${d.name}: price`, step: "±10%",
        apply: (s, k) => mapRevenue(s, d.id, (x) => ({ ...x, price: scaleRule(x.price, 1 + k * LEVEL) })),
      });
    }
    const growthRule = direct ? d.amount : d.volume;
    if (d.growthMode === "ramp" && d.ramp.matureGrowthPct !== 0) {
      out.push({
        key: `growth-${d.id}`, label: `${d.name}: growth once mature`, step: "±20% of the rate",
        apply: (s, k) => mapRevenue(s, d.id, (x) => ({ ...x, ramp: { ...x.ramp, matureGrowthPct: x.ramp.matureGrowthPct * (1 + k * GROWTH) } })),
      });
    } else if (d.growthMode === "rule" && growthRule.phases.some((p) => p.growthPct !== 0)) {
      out.push({
        key: `growth-${d.id}`, label: `${d.name}: growth rate`, step: "±20% of the rate",
        apply: (s, k) => mapRevenue(s, d.id, (x) => (direct
          ? { ...x, amount: scaleGrowth(x.amount, 1 + k * GROWTH) }
          : { ...x, volume: scaleGrowth(x.volume, 1 + k * GROWTH) })),
      });
    }
  }
  for (const d of state.revenueDrivers.filter((x) => x.enabled && x.directCosts.length > 0)) {
    out.push({
      key: `direct-${d.id}`, label: `${d.name}: direct costs`, step: "±10%",
      apply: (s, k) => mapRevenue(s, d.id, (x) => ({
        ...x, directCosts: x.directCosts.map((c) => ({ ...c, rule: scaleRule(c.rule, 1 + k * LEVEL) })),
      })),
    });
  }
  for (const c of state.costDrivers.filter((x) => x.enabled)) {
    out.push({
      key: `cost-${c.id}`, label: c.name, step: "±10%",
      apply: (s, k) => ({ ...s, costDrivers: s.costDrivers.map((x) => (x.id === c.id ? { ...x, rule: scaleRule(x.rule, 1 + k * LEVEL) } : x)) }),
    });
  }
  for (const p of state.payroll.filter((x) => x.enabled)) {
    out.push({
      key: `payroll-${p.id}`, label: `Payroll: ${p.title}`, step: "±10% salary",
      apply: (s, k) => ({ ...s, payroll: s.payroll.map((x) => (x.id === p.id ? { ...x, monthlySalary: x.monthlySalary * (1 + k * LEVEL) } : x)) }),
    });
  }
  out.push({
    key: "dso", label: "Days customers take to pay", step: "±15 days",
    apply: (s, k) => ({ ...s, config: { ...s.config, dsoDays: Math.max(0, s.config.dsoDays + k * DSO_DAYS) } }),
  });
  if (state.assets.some((c) => c.enabled && c.cost > 0)) {
    out.push({
      key: "capex", label: "All asset purchases (CapEx)", step: "±20%",
      apply: (s, k) => ({ ...s, assets: s.assets.map((a) => ({ ...a, cost: a.cost * (1 + k * CAPEX) })) }),
    });
  }
  return out;
}

const read = (state: ModelState, metric: SensitivityMetric) => computeInsights(calculateModel(state))[metric];

export function runSensitivity(state: ModelState, metric: SensitivityMetric): SensitivityResult {
  const items = tweaks(state).map((t) => {
    const low = read(t.apply(state, -1), metric);
    const high = read(t.apply(state, 1), metric);
    return { key: t.key, label: t.label, step: t.step, low, high, swing: Math.abs(high - low) };
  });
  return { metric, base: read(state, metric), items: items.sort((a, b) => b.swing - a.swing) };
}
