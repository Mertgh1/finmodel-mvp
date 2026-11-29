"use client";

import type { ScenarioResult } from "@/components/scenarios/useScenarios";
import { formatCurrency, formatCurrencyCompact, formatMonthLabel, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/locale";

function Tile({ label, value, sub, bad }: { label: string; value: string; sub?: string; bad?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl border bg-card px-3 py-2.5 shadow-xs">
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      <p className={cn("truncate text-xl font-semibold tabular-nums", bad && "text-red-600")}>{value}</p>
      {sub && <p className="truncate text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** What the model says, in sentences and headline numbers (base case, with the worst case for context). */
export function HeadlineSummary({ base, worst, currency }: { base: ScenarioResult; worst: ScenarioResult; currency: string }) {
  const t = useT();
  const i = base.insights;
  const w = worst.insights;
  const money = (v: number) => formatCurrencyCompact(v, currency);
  const at = (m: number) => `${formatMonthLabel(base.calc.months[m])} (M${m + 1})`;
  const last = i.years;

  const sentences = [
    i.revenueGrowthMultiple > 0
      ? t("Revenue grows from {a} in Year 1 to {b} in Year {n}, about {x}× over the plan.", { a: money(i.revenueByYear[0]), b: money(i.revenueByYear[last - 1]), n: last, x: i.revenueGrowthMultiple.toFixed(1) })
      : t("Revenue reaches {b} in Year {n}.", { b: money(i.revenueByYear[last - 1]), n: last }),
    i.sustainedProfitMonth !== null
      ? t("EBITDA turns positive for good in {m}; final-year EBITDA margin: {p}.", { m: at(i.sustainedProfitMonth), p: formatPercent(i.finalEbitdaMargin, 0) })
      : t("EBITDA is still negative at the end of the plan; final-year EBITDA margin: {p}.", { p: formatPercent(i.finalEbitdaMargin, 0) }),
    i.cashNegativeMonth !== null
      ? t("Cash runs out in {m}: the plan needs at least {v} of extra funding.", { m: at(i.cashNegativeMonth), v: money(i.fundingNeed) })
      : t("Cash never runs out in the base case; its low point is {v} in {m}.", { v: money(i.minCash), m: at(i.minCashMonth) }),
    w.fundingNeed > 0 && i.fundingNeed === 0
      ? t("In the worst case it would need {v}, so the plan has little room for error.", { v: money(w.fundingNeed) })
      : w.fundingNeed > i.fundingNeed
        ? t("In the worst case the funding need rises to {v}.", { v: money(w.fundingNeed) })
        : t("Even the worst case keeps cash above zero."),
  ];

  return (
    <div className="space-y-3">
      <div className="rounded-xl border bg-card p-4 shadow-xs">
        <p className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("What the model says (base case)")}</p>
        <ul className="space-y-1 text-[15px] leading-relaxed">
          {sentences.map((s, n) => <li key={n}>{s}</li>)}
        </ul>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <Tile label={t("{n}-year revenue", { n: last })} value={money(i.totalRevenue)} sub={`${t("Year {n}", { n: last })}: ${money(i.revenueByYear[last - 1])}`} />
        <Tile label={t("{n}-year EBITDA", { n: last })} value={money(i.totalEbitda)} bad={i.totalEbitda < 0} sub={t("Final-year margin {p}", { p: formatPercent(i.finalEbitdaMargin, 0) })} />
        <Tile label={t("Profitable from")} value={i.sustainedProfitMonth === null ? t("Not yet") : `M${i.sustainedProfitMonth + 1}`}
          bad={i.sustainedProfitMonth === null} sub={i.sustainedProfitMonth === null ? t("within the plan") : formatMonthLabel(base.calc.months[i.sustainedProfitMonth])} />
        <Tile label={t("Lowest cash")} value={money(i.minCash)} bad={i.minCash < 0} sub={formatMonthLabel(base.calc.months[i.minCashMonth])} />
        <Tile label={t("Funding needed")} value={i.fundingNeed > 0 ? money(i.fundingNeed) : t("None")} bad={i.fundingNeed > 0}
          sub={`${t("Worst case:")} ${w.fundingNeed > 0 ? money(w.fundingNeed) : t("none")}`} />
        <Tile label={t("Cash at end")} value={money(i.endingCash)} bad={i.endingCash < 0} sub={formatCurrency(i.endingCash, currency)} />
      </div>
    </div>
  );
}
