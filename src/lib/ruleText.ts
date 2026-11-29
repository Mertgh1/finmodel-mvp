import type { Rule, RulePhase } from "@/types/model";

/**
 * Plain-language description of a rule, e.g.
 * "From M4: $54,000 · +7%/mo · from M16: +0.5%/mo · seasonal · 2 manual edits".
 * Display only: no calculation. Pass a translator to localise the words.
 */

export type Translator = (en: string, vars?: Record<string, string | number>) => string;
const identity: Translator = (en, vars) =>
  vars ? en.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : en;

const pct = (v: number) => `${v > 0 ? "+" : ""}${Number(v.toFixed(2))}%`;

export function growthText(p: Pick<RulePhase, "growthPct" | "basis">, t: Translator = identity): string {
  if (p.growthPct === 0) return t("flat");
  switch (p.basis) {
    case "monthly":
      return t("{p}/mo", { p: pct(p.growthPct) });
    case "annual_smooth":
      return t("{p}/yr", { p: pct(p.growthPct) });
    case "annual_step":
      return t("{p} each year", { p: pct(p.growthPct) });
  }
}

export function describeRule(rule: Rule, fmt: (value: number) => string, t: Translator = identity): string {
  const parts: string[] = [
    rule.startMonth === 0 ? fmt(rule.startValue) : t("From M{m}: {v}", { m: rule.startMonth + 1, v: fmt(rule.startValue) }),
  ];
  for (const p of [...rule.phases].sort((a, b) => a.fromMonth - b.fromMonth)) {
    const when = p.fromMonth <= rule.startMonth ? "" : t("from M{m}: ", { m: p.fromMonth + 1 });
    const jump = p.resetValue !== null && p.fromMonth > rule.startMonth ? `${fmt(p.resetValue)}, ` : "";
    parts.push(`${when}${jump}${growthText(p, t)}`);
  }
  if (rule.seasonality) parts.push(t("seasonal"));
  if (rule.endMonth !== null) parts.push(t("ends M{m}", { m: rule.endMonth + 1 }));
  if (rule.overrides.length) parts.push(t(rule.overrides.length === 1 ? "{n} manual edit" : "{n} manual edits", { n: rule.overrides.length }));
  return parts.join(" · ");
}
