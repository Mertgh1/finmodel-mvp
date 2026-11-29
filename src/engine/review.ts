import type { ModelState, Rule } from "@/types/model";
import { sumByYear } from "./annualSummary";
import type { ModelInsights } from "./insights";
import type { CalculatedModel } from "./types";

/**
 * Blind-spot review: deterministic checks for what a CFO or investor would challenge.
 * Each finding explains what was noticed, why it matters, and what to consider.
 */

export type Severity = "critical" | "warning" | "info";

export interface Finding {
  id: string;
  severity: Severity;
  area: "Cash" | "Revenue" | "Costs" | "Funding" | "Assumptions";
  title: string;
  detail: string;
  suggestion: string;
}

export interface ReviewInput {
  state: ModelState;
  base: CalculatedModel;
  baseInsights: ModelInsights;
  worstInsights: ModelInsights;
  /** Formats currency for messages (keeps this module free of locale code). */
  money: (v: number) => string;
  /** "M7 (Jul '27)" for a month index. */
  month: (m: number) => string;
}

const hasGrowth = (r: Rule) => r.phases.some((p) => p.growthPct !== 0);
const maxMonthlyRate = (r: Rule) => Math.max(0, ...r.phases.map((p) =>
  p.basis === "monthly" ? p.growthPct : ((1 + p.growthPct / 100) ** (1 / 12) - 1) * 100));

export function reviewModel({ state, base, baseInsights: b, worstInsights: w, money, month }: ReviewInput): Finding[] {
  const out: Finding[] = [];
  const add = (f: Finding) => out.push(f);
  const months = base.months.length;
  const streams = state.revenueDrivers.filter((d) => d.enabled);
  const costs = state.costDrivers.filter((c) => c.enabled);
  const fixed = costs.filter((c) => c.type === "fixed_monthly");
  const revY = b.revenueByYear;

  // ---- Cash and funding
  if (b.cashNegativeMonth !== null) {
    add({ id: "cash-negative", severity: "critical", area: "Cash", title: `The base case runs out of cash in ${month(b.cashNegativeMonth)}`,
      detail: `Cash bottoms out at ${money(b.minCash)} in ${month(b.minCashMonth)}. Without more money the business cannot pay its bills.`,
      suggestion: `Plan to raise at least ${money(b.fundingNeed)} plus a buffer before ${month(b.cashNegativeMonth)}, or slow hiring and spending.` });
  } else if (w.cashNegativeMonth !== null) {
    add({ id: "worst-cash", severity: "warning", area: "Cash", title: "The worst case runs out of cash",
      detail: `If the worst-case assumptions happen, cash goes negative and up to ${money(w.fundingNeed)} would be needed.`,
      suggestion: "Decide now what you would cut or raise if early results track the worst case, and which monthly signal triggers it." });
  } else if (b.minCash < Math.max(0, ...base.incomeStatement.totalOpex.slice(0, 12)) * 3) {
    add({ id: "thin-buffer", severity: "warning", area: "Cash", title: "The cash buffer gets thin",
      detail: `Lowest cash is ${money(b.minCash)} in ${month(b.minCashMonth)}, less than about three months of operating costs.`,
      suggestion: "Consider a bigger starting balance or a credit line so a slow month doesn't become a crisis." });
  }
  if (b.sustainedProfitMonth === null) {
    add({ id: "never-profitable", severity: "warning", area: "Funding", title: "The plan does not reach lasting profitability",
      detail: "EBITDA is still negative at the end of the horizon, so the business keeps needing outside money.",
      suggestion: "Check pricing, direct costs and the size of the team, or extend the horizon to see when it turns." });
  }

  // ---- Revenue
  for (const d of streams) {
    const r = d.type === "monthly_direct" ? d.amount : d.volume;
    const rate = maxMonthlyRate(r);
    const values = base.schedules.revenue.byDriver.find((l) => l.id === d.id)?.revenue ?? [];
    const firstNonZero = values.find((v) => v > 0) ?? 0;
    const multiple = firstNonZero > 0 ? (values.at(-1) ?? 0) / firstNonZero : 0;
    if (rate >= 8 || multiple >= 20) {
      add({ id: `growth-${d.id}`, severity: "warning", area: "Revenue", title: `${d.name} grows very fast`,
        detail: `Its growth rule (up to ${rate.toFixed(1)}% a month) makes it about ${multiple.toFixed(0)}× its first month by the end of the plan.`,
        suggestion: "Add a slow-down phase as the market saturates, and check the growth against how you will acquire those customers." });
    }
    if (d.type !== "monthly_direct" && !hasGrowth(d.price) && months >= 36) {
      add({ id: `price-${d.id}`, severity: "info", area: "Revenue", title: `${d.name}: prices never rise`,
        detail: `Over ${months / 12} years, costs such as salaries and rent go up while this price stays flat.`,
        suggestion: "Consider a yearly price increase in line with inflation, or note why prices will stay flat." });
    }
  }
  const lastRev = revY.at(-1) ?? 0;
  if (streams.length === 1) {
    add({ id: "single-stream", severity: "info", area: "Revenue", title: "All revenue comes from one stream",
      detail: `Everything depends on ${streams[0].name}.`, suggestion: "Model a second stream, or test a weaker version of this one in the worst case." });
  } else if (lastRev > 0) {
    const shares = base.schedules.revenue.byDriver.map((l) => ({ name: l.name, share: (sumByYear(l.revenue).at(-1) ?? 0) / lastRev }));
    const top = shares.sort((a, c) => c.share - a.share)[0];
    if (top && top.share > 0.75) {
      add({ id: "concentration", severity: "info", area: "Revenue", title: `${top.name} is ${(top.share * 100).toFixed(0)}% of final-year revenue`,
        detail: "The plan rests mostly on one stream.", suggestion: "Stress that stream on its own in the worst case or the sensitivity table." });
    }
  }

  // ---- Costs
  for (const d of streams.filter((x) => x.directCosts.length === 0)) {
    add({ id: `no-cogs-${d.id}`, severity: "warning", area: "Costs", title: `${d.name} has no direct costs`,
      detail: "No direct cost is attached to this driver, so every sale looks like pure profit.",
      suggestion: d.offering === "service"
        ? "Add the staff time per session, consumables, commission or device maintenance this service uses."
        : "Add the product cost, handling, packaging, delivery or payment fees of each sale." });
  }
  if (!state.payroll.some((p) => p.enabled) && !fixed.some((c) => /salar|payroll|staff|team|wage|people|employee|hire/i.test(c.name))) {
    add({ id: "no-people", severity: "warning", area: "Costs", title: "No people costs",
      detail: "The payroll is empty. Even founder-run businesses usually need to pay someone.",
      suggestion: "Add the team on the Payroll page (with yearly raises), or note who works unpaid and until when." });
  }
  for (const c of fixed.filter((x) => /rent|lease/i.test(x.name) && !hasGrowth(x.rule))) {
    add({ id: `rent-${c.id}`, severity: "info", area: "Costs", title: `${c.name} never increases`,
      detail: "Leases usually escalate every year.", suggestion: "Give it a yearly step raise (often 3–5%)." });
  }
  if (revY.length >= 2 && revY[0] > 0 && lastRev >= 3 * revY[0]) {
    const fixedY = sumByYear(base.schedules.costs.byDriver.filter((l) => fixed.some((f) => f.id === l.id))
      .reduce((acc, l) => acc.map((v, m) => v + l.cost[m]), new Array<number>(months).fill(0)));
    if ((fixedY.at(-1) ?? 0) < (fixedY[0] || 1) * 1.3) {
      add({ id: "costs-dont-scale", severity: "warning", area: "Costs", title: "Overheads barely grow while revenue multiplies",
        detail: `Revenue grows about ${(lastRev / revY[0]).toFixed(1)}× but fixed costs grow less than 30%.`,
        suggestion: "Plan the hires, systems and space that this growth needs; it is the most common optimistic blind spot." });
    }
  }
  if (!costs.some((c) => c.category === "opex_sm") && streams.some((d) => maxMonthlyRate(d.type === "monthly_direct" ? d.amount : d.volume) > 2)) {
    add({ id: "no-marketing", severity: "warning", area: "Costs", title: "Growth without sales or marketing spend",
      detail: "Revenue is set to grow, but there is no sales and marketing cost.", suggestion: "Add the spend that wins those customers, or explain the channel." });
  }
  const gm = b.finalGrossMargin;
  if (lastRev > 0 && (gm > 0.9 || gm < 0)) {
    add({ id: "gross-margin", severity: "info", area: "Costs", title: `Final-year gross margin is ${(gm * 100).toFixed(0)}%`,
      detail: gm < 0 ? "Each sale costs more than it earns." : "That is unusually high; check that all direct costs are included.",
      suggestion: "Compare with businesses like yours." });
  }

  // ---- Funding and assumptions
  const lastDebt = base.balanceSheet.debtPrincipal.at(-1) ?? 0;
  if (lastDebt > 1) {
    add({ id: "debt-left", severity: "info", area: "Funding", title: `${money(lastDebt)} of debt is still owed at the end`,
      detail: "Repayments continue after the horizon.", suggestion: "Check the plan can keep paying, or refinance it in time." });
  }
  const late = [
    ...state.assets.filter((c) => c.enabled && c.purchaseMonth >= months).map((c) => c.name),
    ...state.debtItems.filter((d) => d.enabled && d.startMonth >= months).map((d) => d.name),
  ];
  if (late.length) {
    add({ id: "outside-horizon", severity: "warning", area: "Assumptions", title: "Some items fall outside the horizon",
      detail: `${late.join(", ")} start after the last modelled month, so they have no effect.`, suggestion: "Extend the horizon or move them earlier." });
  }
  if (state.config.dsoDays === 0 && streams.length > 0) {
    add({ id: "dso-zero", severity: "info", area: "Assumptions", title: "Customers are assumed to pay immediately",
      detail: "With 0 days to pay, no cash is ever tied up in receivables.", suggestion: "Use realistic payment terms if you invoice anyone." });
  }
  if (state.config.corporateTaxRate === 0) {
    add({ id: "tax-zero", severity: "info", area: "Assumptions", title: "No corporate tax",
      detail: "Profits are taxed at 0%.", suggestion: "Confirm the rate (and any losses carried forward) with an accountant." });
  }
  const order: Severity[] = ["critical", "warning", "info"];
  return out.sort((a, c) => order.indexOf(a.severity) - order.indexOf(c.severity));
}
