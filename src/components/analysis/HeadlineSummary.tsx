"use client";

import type { ScenarioResult } from "@/components/scenarios/useScenarios";
import { formatCurrency, formatCurrencyCompact, formatMonthLabel, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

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
  const i = base.insights;
  const w = worst.insights;
  const money = (v: number) => formatCurrencyCompact(v, currency);
  const at = (m: number) => `${formatMonthLabel(base.calc.months[m])} (M${m + 1})`;
  const last = i.years;

  const sentences = [
    i.revenueGrowthMultiple > 0
      ? `Revenue grows from ${money(i.revenueByYear[0])} in Year 1 to ${money(i.revenueByYear[last - 1])} in Year ${last}, about ${i.revenueGrowthMultiple.toFixed(1)}× over the plan.`
      : `Revenue reaches ${money(i.revenueByYear[last - 1])} in Year ${last}.`,
    i.sustainedProfitMonth !== null
      ? `EBITDA turns positive for good in ${at(i.sustainedProfitMonth)}; final-year EBITDA margin: ${formatPercent(i.finalEbitdaMargin, 0)}.`
      : `EBITDA is still negative at the end of the plan; final-year EBITDA margin: ${formatPercent(i.finalEbitdaMargin, 0)}.`,
    i.cashNegativeMonth !== null
      ? `Cash runs out in ${at(i.cashNegativeMonth)}: the plan needs at least ${money(i.fundingNeed)} of extra funding.`
      : `Cash never runs out in the base case; its low point is ${money(i.minCash)} in ${at(i.minCashMonth)}.`,
    w.fundingNeed > 0 && i.fundingNeed === 0
      ? `In the worst case it would need ${money(w.fundingNeed)}, so the plan has little room for error.`
      : w.fundingNeed > i.fundingNeed
        ? `In the worst case the funding need rises to ${money(w.fundingNeed)}.`
        : `Even the worst case keeps cash above zero.`,
  ];

  return (
    <div className="space-y-3">
      <div className="rounded-xl border bg-card p-4 shadow-xs">
        <p className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">What the model says (base case)</p>
        <ul className="space-y-1 text-[15px] leading-relaxed">
          {sentences.map((s, n) => <li key={n}>{s}</li>)}
        </ul>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <Tile label={`${last}-year revenue`} value={money(i.totalRevenue)} sub={`Year ${last}: ${money(i.revenueByYear[last - 1])}`} />
        <Tile label={`${last}-year EBITDA`} value={money(i.totalEbitda)} bad={i.totalEbitda < 0} sub={`Final-year margin ${formatPercent(i.finalEbitdaMargin, 0)}`} />
        <Tile label="Profitable from" value={i.sustainedProfitMonth === null ? "Not yet" : `M${i.sustainedProfitMonth + 1}`}
          bad={i.sustainedProfitMonth === null} sub={i.sustainedProfitMonth === null ? "within the plan" : formatMonthLabel(base.calc.months[i.sustainedProfitMonth])} />
        <Tile label="Lowest cash" value={money(i.minCash)} bad={i.minCash < 0} sub={formatMonthLabel(base.calc.months[i.minCashMonth])} />
        <Tile label="Funding needed" value={i.fundingNeed > 0 ? money(i.fundingNeed) : "None"} bad={i.fundingNeed > 0}
          sub={`Worst case: ${w.fundingNeed > 0 ? money(w.fundingNeed) : "none"}`} />
        <Tile label="Cash at end" value={money(i.endingCash)} bad={i.endingCash < 0} sub={formatCurrency(i.endingCash, currency)} />
      </div>
    </div>
  );
}
