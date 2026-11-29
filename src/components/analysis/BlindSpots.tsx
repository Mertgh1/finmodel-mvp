"use client";

import { AlertOctagon, AlertTriangle, HelpCircle, Info, Loader2, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import type { ScenarioResult } from "@/components/scenarios/useScenarios";
import { COST_INPUT, DIRECT_INPUT, revenueFields } from "@/components/studio/labels";
import { Button } from "@/components/ui/button";
import type { AiReview } from "@/copilot/schemas";
import { summarizeState } from "@/copilot/summary";
import { reviewModel, type Finding, type Severity } from "@/engine/review";
import { requestReview } from "@/lib/copilotClient";
import { currencySymbol, formatCurrencyCompact, formatMonthLabel } from "@/lib/format";
import { describeRule } from "@/lib/ruleText";
import { formatUnitValue } from "@/lib/units";
import { cn } from "@/lib/utils";
import { useCopilotStore } from "@/store/useCopilotStore";
import { useModelStore } from "@/store/useModelStore";
import { useT } from "@/i18n/locale";

const SEVERITY: Record<Severity, { label: string; icon: typeof Info; cls: string }> = {
  critical: { label: "Critical", icon: AlertOctagon, cls: "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-100" },
  warning: { label: "Check this", icon: AlertTriangle, cls: "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100" },
  info: { label: "Worth a thought", icon: Info, cls: "border-border bg-card" },
};

function FindingCard({ f }: { f: Finding }) {
  const t = useT();
  const s = SEVERITY[f.severity];
  return (
    <li className={cn("rounded-lg border p-3", s.cls)}>
      <p className="flex items-center gap-1.5 text-sm font-medium">
        <s.icon className="size-4 shrink-0" aria-hidden /> <span className="sr-only">{t(s.label)}:</span>{f.title}
        <span className="ms-auto text-[10px] font-normal tracking-wide uppercase opacity-70">{t(s.label)} · {f.area}</span>
      </p>
      <p className="mt-1 text-xs opacity-90">{f.detail}</p>
      <p className="mt-1 text-xs"><span className="font-medium">{t("Consider:")} </span>{f.suggestion}</p>
    </li>
  );
}

/** Built-in blind-spot checks, plus an optional AI review specific to this business. */
export function BlindSpots({ base, worst }: { base: ScenarioResult; worst: ScenarioResult }) {
  const t = useT();
  const state = useModelStore((s) => s.state);
  const aiAvailable = useCopilotStore((s) => s.aiAvailable);
  const setAvailable = useCopilotStore((s) => s.setAvailable);
  const [ai, setAi] = useState<{ kind: "idle" | "loading" } | { kind: "done"; review: AiReview } | { kind: "error"; message: string }>({ kind: "idle" });
  const cur = state.config.currency;
  const money = (v: number) => formatCurrencyCompact(v, cur);
  const month = (m: number) => `M${m + 1} (${formatMonthLabel(base.calc.months[m])})`;

  const findings = useMemo(
    () => reviewModel({ state, base: base.calc, baseInsights: base.insights, worstInsights: worst.insights, money, month }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- money/month derive from state & base
    [state, base, worst],
  );

  const askAi = async () => {
    setAi({ kind: "loading" });
    const sym = currencySymbol(cur);
    const rules = [
      ...state.revenueDrivers.filter((d) => d.enabled).flatMap((d) => [
        ...revenueFields(d.type, d.offering).map((f) => `${d.name} (${d.offering}) · ${f.label}: ${describeRule(d[f.field], (v) => formatUnitValue(v, f.unit, sym))}`),
        ...d.directCosts.map((c) => `${d.name} · direct cost ${c.name} (${c.kind}${c.kind === "labor" ? `, ${c.minutesPerUnit} min/unit` : ""}): ${describeRule(c.rule, (v) => formatUnitValue(v, DIRECT_INPUT[c.kind].unit, sym))}`),
      ]),
      ...state.costDrivers.filter((c) => c.enabled).map((c) =>
        `${c.name} (${c.category}, ${c.type}${c.type === "percent_of_revenue" ? ` of ${c.revenueScope} revenue` : ""}): ${describeRule(c.rule, (v) => formatUnitValue(v, COST_INPUT[c.type].unit, sym))}`),
      ...state.payroll.filter((p) => p.enabled).map((p) => `Role ${p.title}: ${money(p.monthlySalary)}/month, +${p.annualRaisePct}%/yr, headcount ${describeRule(p.headcount, (v) => String(v))}`),
      ...state.assets.filter((c) => c.enabled).map((c) => `Asset ${c.name}: ${money(c.cost)} in M${c.purchaseMonth + 1}, ${c.usefulLifeMonths}-month life, ${c.method}`),
      ...state.debtItems.filter((d) => d.enabled).map((d) => `Loan ${d.name}: ${money(d.principal)} at ${(d.annualInterestRate * 100).toFixed(1)}%, M${d.startMonth + 1}, ${d.termMonths} months`),
    ].slice(0, 80);
    const i = base.insights;
    const results = [
      ...i.revenueByYear.map((v, y) => `Year ${y + 1}: revenue ${money(v)}, EBITDA ${money(i.ebitdaByYear[y])}, year-end cash ${money(i.endingCashByYear[y])}`),
      `Lowest cash ${money(i.minCash)} in ${month(i.minCashMonth)}; funding need ${money(i.fundingNeed)} (worst case ${money(worst.insights.fundingNeed)})`,
      `Profitable from ${i.sustainedProfitMonth === null ? "never within the plan" : month(i.sustainedProfitMonth)}`,
    ];
    const res = await requestReview({ model: summarizeState(state), rules, results, alreadyFlagged: findings.map((f) => f.title) });
    if (res.ok) {
      setAvailable(true);
      setAi({ kind: "done", review: res.data });
    } else {
      if (res.code === "missing_api_key") setAvailable(false);
      setAi({ kind: "error", message: res.error });
    }
  };

  return (
    <div className="space-y-3">
      {findings.length === 0
        ? <p className="text-sm text-muted-foreground">{t("The built-in checks found nothing to flag.")}</p>
        : <ul className="space-y-2">{findings.map((f) => <FindingCard key={f.id} f={f} />)}</ul>}

      <div className="space-y-2 rounded-lg border border-violet-200 bg-violet-50/40 p-3 dark:border-violet-900 dark:bg-violet-950/20">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="size-4 text-violet-500" />
          <p className="flex-1 text-sm font-medium">{t("Deeper review for this specific business")}</p>
          <Button size="sm" variant="outline" onClick={askAi} disabled={ai.kind === "loading" || aiAvailable === false}>
            {ai.kind === "loading" ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {ai.kind === "loading" ? t("Reviewing…") : ai.kind === "done" ? t("Review again") : t("Ask AI to review")}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {aiAvailable === false
            ? "AI is not configured on this server (set ANTHROPIC_API_KEY). The checks above still run."
            : t("Claude reads your brief, every rule and the results, and points out industry-specific gaps the checks above can't know about.")}
        </p>
        {ai.kind === "error" && <p className="text-xs text-red-600" role="status">{ai.message}</p>}
        {ai.kind === "done" && (
          <ul className="space-y-2">
            {ai.review.blindSpots.map((b, n) => (
              <li key={n} className="rounded-md border bg-card p-2.5">
                <p className="text-sm font-medium">{b.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{b.detail}</p>
                <p className="mt-1 flex gap-1.5 text-xs"><HelpCircle className="mt-0.5 size-3.5 shrink-0 text-violet-500" aria-hidden />{b.question}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
