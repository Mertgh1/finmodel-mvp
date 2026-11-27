import { zeroRule } from "@/engine/rules";
import { newId } from "@/store/factories";
import type { Rule } from "@/types/model";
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
      ...rest.map((s) => ({
        fromMonth: s.fromMonth,
        growthPct: s.growthPct,
        basis: s.basis,
        resetValue: s.value === null ? null : s.value * scale,
      })),
    ],
    endMonth: null,
    seasonality: null,
    overrides: [],
  };
}

/** Keep the id only if it names an existing item of the right kind; otherwise mint a new one. */
const resolveId = (targetId: string | null, existing: { id: string }[], prefix: string) =>
  targetId && existing.some((e) => e.id === targetId) ? targetId : newId(prefix);

/**
 * Converts Claude's compact proposal into rule-based domain objects and validates them with
 * the model's Zod schemas (month ranges, non-negative amounts). Throws a ZodError if anything
 * is out of range. Obvious unit slips (50 instead of 0.5 for a percentage) are corrected and
 * disclosed in `filledGaps`.
 */
export function aiProposalToDomain(ai: AiProposal, model: StateSummary): CopilotProposal {
  const notes: string[] = [];

  const revenueDrivers = ai.revenueDrivers.map((d) => ({
    id: resolveId(d.targetId, model.revenueDrivers, "rev"),
    name: d.name,
    enabled: true,
    type: d.type,
    price: d.type === "monthly_direct" ? zeroRule() : curveToRule(d.pricePerUnit),
    volume: d.type === "monthly_direct" ? zeroRule() : curveToRule(d.volume),
    amount: d.type === "monthly_direct" ? curveToRule(d.monthlyAmount) : zeroRule(),
  }));

  // Links may name a stream by id (existing) or by name (new or existing).
  const streams = [
    ...model.revenueDrivers.map((s) => ({ id: s.id, name: s.name })),
    ...revenueDrivers.map((s) => ({ id: s.id, name: s.name })),
  ];
  const linkIds = (refs: string[]) => [
    ...new Set(refs.flatMap((ref) => {
      const hit = streams.find((s) => s.id === ref || s.name.toLowerCase() === ref.toLowerCase());
      return hit ? [hit.id] : [];
    })),
  ];

  const costDrivers = ai.costDrivers.map((d) => {
    const percentSlip = d.type === "percent_of_revenue" && d.monthlyInputs.some((s) => (s.value ?? 0) > 1);
    if (percentSlip) notes.push(`Read "${d.name}" inputs as percentages of revenue (e.g. ${d.monthlyInputs[0]?.value} → ${d.monthlyInputs[0]?.value}%).`);
    return {
      id: resolveId(d.targetId, model.costDrivers, "cost"),
      name: d.name,
      enabled: true,
      category: d.category,
      type: d.type,
      rule: curveToRule(d.monthlyInputs, percentSlip ? 0.01 : 1),
      linkedStreamIds: d.type === "fixed_monthly" ? [] : linkIds(d.linkedTo),
    };
  });

  const capexItems = ai.capexItems.map((c) => ({
    id: resolveId(c.targetId, model.capexItems, "capex"),
    name: c.name,
    enabled: true,
    purchaseMonth: c.purchaseMonth,
    amount: c.amount,
    usefulLifeMonths: c.usefulLifeMonths,
  }));

  const debtItems = ai.debtItems.map((d) => {
    let rate = d.annualInterestRate;
    if (rate > 1) {
      rate /= 100;
      notes.push(`Read the ${d.name} interest rate as ${d.annualInterestRate}% per year.`);
    }
    return {
      id: resolveId(d.targetId, model.debtItems, "debt"),
      name: d.name,
      enabled: true,
      principal: d.principal,
      annualInterestRate: rate,
      startMonth: d.startMonth,
      termMonths: d.termMonths,
    };
  });

  return CopilotProposalSchema.parse({
    revenueDrivers,
    costDrivers,
    capexItems,
    debtItems,
    filledGaps: [...ai.filledGaps, ...notes],
    followUpQuestions: ai.followUpQuestions.slice(0, 5),
    summary: ai.summary,
  });
}
