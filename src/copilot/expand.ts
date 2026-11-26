import { flatSeries, seriesFromSegments } from "@/engine/inputHelpers";
import { newId } from "@/store/factories";
import type { MonthlySeries } from "@/types/model";
import { CopilotProposalSchema, type AiProposal, type CopilotProposal, type StateSummary } from "./schemas";

type Curve = AiProposal["revenueDrivers"][number]["volume"];

/** Piecewise curve → exact 36-month series (percent growth → decimal). */
export const expandCurve = (curve: Curve): MonthlySeries =>
  seriesFromSegments(curve.map((s) => ({ fromMonth: s.fromMonth, value: s.value, momGrowthRate: s.momGrowthPct / 100 })));

/** Keep the id only if it names an existing item of the right kind; otherwise mint a new one. */
const resolveId = (targetId: string | null, existing: { id: string }[], prefix: string) =>
  targetId && existing.some((e) => e.id === targetId) ? targetId : newId(prefix);

/**
 * Converts Claude's compact proposal into domain objects and validates them with the model's
 * Zod schemas (exact 36-element arrays, month ranges, non-negative amounts). Throws a
 * ZodError if anything is out of range. Obvious unit slips (50 instead of 0.5 for a
 * percentage) are corrected and disclosed in `filledGaps`.
 */
export function aiProposalToDomain(ai: AiProposal, model: StateSummary): CopilotProposal {
  const notes: string[] = [];

  const revenueDrivers = ai.revenueDrivers.map((d) => ({
    id: resolveId(d.targetId, model.revenueDrivers, "rev"),
    name: d.name,
    enabled: true,
    type: d.type,
    pricePerUnit: d.type === "monthly_direct" ? flatSeries(0) : expandCurve(d.pricePerUnit),
    volume: d.type === "monthly_direct" ? flatSeries(0) : expandCurve(d.volume),
    monthlyAmount: d.type === "monthly_direct" ? expandCurve(d.monthlyAmount) : flatSeries(0),
  }));

  const costDrivers = ai.costDrivers.map((d) => {
    let curve = d.monthlyInputs;
    if (d.type === "percent_of_revenue" && curve.some((s) => s.value > 1)) {
      curve = curve.map((s) => ({ ...s, value: s.value / 100 }));
      notes.push(`Read "${d.name}" inputs as percentages of revenue (e.g. ${d.monthlyInputs[0]?.value} → ${d.monthlyInputs[0]?.value}%).`);
    }
    return {
      id: resolveId(d.targetId, model.costDrivers, "cost"),
      name: d.name,
      enabled: true,
      category: d.category,
      type: d.type,
      monthlyInputs: expandCurve(curve),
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
    summary: ai.summary,
  });
}
