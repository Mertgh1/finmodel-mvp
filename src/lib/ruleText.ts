import type { Rule, RulePhase } from "@/types/model";

/**
 * Plain-English description of a rule, e.g.
 * "From M4: $54,000 · +7%/mo · from M16: +0.5%/mo · seasonal · 2 manual edits".
 * Display only: no calculation.
 */

const pct = (v: number) => `${v > 0 ? "+" : ""}${Number(v.toFixed(2))}%`;

export function growthText(p: Pick<RulePhase, "growthPct" | "basis">): string {
  if (p.growthPct === 0) return "flat";
  switch (p.basis) {
    case "monthly":
      return `${pct(p.growthPct)}/mo`;
    case "annual_smooth":
      return `${pct(p.growthPct)}/yr`;
    case "annual_step":
      return `${pct(p.growthPct)} each year`;
  }
}

export function describeRule(rule: Rule, fmt: (value: number) => string): string {
  const parts: string[] = [
    rule.startMonth === 0 ? fmt(rule.startValue) : `From M${rule.startMonth + 1}: ${fmt(rule.startValue)}`,
  ];
  for (const p of [...rule.phases].sort((a, b) => a.fromMonth - b.fromMonth)) {
    const when = p.fromMonth <= rule.startMonth ? "" : `from M${p.fromMonth + 1}: `;
    const jump = p.resetValue !== null && p.fromMonth > rule.startMonth ? `${fmt(p.resetValue)}, ` : "";
    parts.push(`${when}${jump}${growthText(p)}`);
  }
  if (rule.seasonality) parts.push("seasonal");
  if (rule.endMonth !== null) parts.push(`ends M${rule.endMonth + 1}`);
  if (rule.overrides.length) parts.push(`${rule.overrides.length} manual edit${rule.overrides.length === 1 ? "" : "s"}`);
  return parts.join(" · ");
}
