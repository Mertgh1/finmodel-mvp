import { zeroRule } from "@/engine/rules";
import { defaultRamp, newId } from "@/store/factories";
import type { BusinessUnit, Rule } from "@/types/model";
import { CopilotProposalSchema, type AiProposal, type CopilotProposal, type StateSummary } from "./schemas";

type Curve = AiProposal["revenueDrivers"][number]["volume"];

/**
 * Claude's segments → a model Rule. The first segment sets where the value starts and how it
 * grows; later segments become growth phases (with a jump when they give a new level).
 */
export function curveToRule(curve: Curve, scale = 1): Rule {
  if (curve.length === 0) return zeroRule();
  const [first, ...rest] = [...curve].sort((a, b) => a.fromMonth - b.fromMonth);
  return {
    startMonth: first.fromMonth,
    startValue: (first.value ?? 0) * scale,
    phases: [
      ...(first.growthPct === 0 ? [] : [{ fromMonth: first.fromMonth, growthPct: first.growthPct, basis: first.basis, resetValue: null }]),
      ...rest.map((s) => ({ fromMonth: s.fromMonth, growthPct: s.growthPct, basis: s.basis, resetValue: s.value === null ? null : s.value * scale })),
    ],
    endMonth: null,
    seasonality: null,
    overrides: [],
  };
}

/** Keep the id only if it names an existing item of the right kind; otherwise mint a new one. */
const resolveId = (targetId: string | null, existing: { id: string }[], prefix: string) =>
  targetId && existing.some((e) => e.id === targetId) ? targetId : newId(prefix);

/** A decimal share that came back as a whole percent (55 instead of 0.55)? */
const looksLikePercent = (curve: Curve) => curve.some((s) => (s.value ?? 0) > 1);

/**
 * Converts Claude's compact proposal into rule-based domain objects and validates them with
 * the model's Zod schemas. Throws a ZodError if anything is out of range. Business units are
 * matched by name (new names create units). Obvious unit slips (55 instead of 0.55 for a
 * percentage, 9 instead of 0.09 for an interest rate) are corrected and disclosed.
 */
export function aiProposalToDomain(ai: AiProposal, model: StateSummary): CopilotProposal {
  const notes: string[] = [];
  const units: BusinessUnit[] = [...model.businessUnits];
  const created: BusinessUnit[] = [];
  const mainUnit = (units.find((u) => !u.central) ?? units[0])?.id;
  const unitId = (name: string): string => {
    const n = name.trim();
    if (!n) return mainUnit ?? unitId("Main business");
    const hit = units.find((u) => u.name.toLowerCase() === n.toLowerCase());
    if (hit) return hit.id;
    const unit = { id: newId("bu"), name: n, central: false };
    units.push(unit);
    created.push(unit);
    return unit.id;
  };
  const share = (name: string, curve: Curve) => {
    if (!looksLikePercent(curve)) return curveToRule(curve);
    notes.push(`Read "${name}" as a percentage (e.g. ${curve[0]?.value} → ${curve[0]?.value}%).`);
    return curveToRule(curve, 0.01);
  };

  const revenueDrivers = ai.revenueDrivers.map((d) => {
    const direct = d.type === "monthly_direct";
    return {
      id: resolveId(d.targetId, model.revenueDrivers, "rev"),
      name: d.name, enabled: true, offering: d.offering, type: d.type,
      // The AI describes a custom curve: keep it as a rule, sold in its unit from Month 1.
      deployments: [{ unitId: unitId(d.unitName), openMonth: 0, scalePct: 100 }],
      growthMode: "rule" as const,
      ramp: defaultRamp(d.offering, d.type),
      season: null,
      price: direct ? zeroRule() : curveToRule(d.pricePerUnit),
      volume: direct ? zeroRule() : curveToRule(d.volume),
      amount: direct ? curveToRule(d.monthlyAmount) : zeroRule(),
      directCosts: d.directCosts.map((c) => ({
        id: newId("dc"), name: c.name, kind: c.kind,
        rule: c.kind === "percent_of_revenue" ? share(`${d.name}: ${c.name}`, c.curve) : curveToRule(c.curve),
        minutesPerUnit: c.kind === "labor" ? c.minutesPerUnit : 0,
      })),
    };
  });

  const costDrivers = ai.costDrivers.map((c) => ({
    id: resolveId(c.targetId, model.costDrivers, "cost"),
    name: c.name, enabled: true, unitId: unitId(c.unitName), category: c.category, type: c.type,
    rule: c.type === "percent_of_revenue" ? share(c.name, c.monthlyInputs) : curveToRule(c.monthlyInputs),
    revenueScope: c.revenueScope,
  }));

  const payroll = ai.payroll.map((p) => ({
    id: resolveId(p.targetId, model.payroll, "pay"),
    title: p.title, enabled: true, unitId: unitId(p.unitName), category: p.category,
    headcount: curveToRule(p.headcount), monthlySalary: p.monthlySalary, annualRaisePct: p.annualRaisePct, employerCostPct: p.employerCostPct,
  }));

  const assets = ai.assets.map((a) => ({
    id: resolveId(a.targetId, model.assets, "asset"),
    name: a.name, enabled: true, unitId: unitId(a.unitName), category: a.category || "Equipment",
    purchaseMonth: a.purchaseMonth, cost: a.cost, usefulLifeMonths: a.usefulLifeMonths, method: a.method,
    decliningRatePct: a.method === "declining_balance" ? a.decliningRatePct : 0, salvageValue: a.salvageValue,
  }));

  const debtItems = ai.debtItems.map((d) => {
    let rate = d.annualInterestRate;
    if (rate > 1) {
      rate /= 100;
      notes.push(`Read the ${d.name} interest rate as ${d.annualInterestRate}% per year.`);
    }
    return {
      id: resolveId(d.targetId, model.debtItems, "debt"),
      name: d.name, enabled: true, principal: d.principal, annualInterestRate: rate, startMonth: d.startMonth, termMonths: d.termMonths,
    };
  });

  return CopilotProposalSchema.parse({
    businessUnits: created,
    revenueDrivers, costDrivers, payroll, assets, debtItems,
    filledGaps: [...ai.filledGaps, ...notes],
    followUpQuestions: ai.followUpQuestions.slice(0, 5),
    summary: ai.summary,
  });
}
