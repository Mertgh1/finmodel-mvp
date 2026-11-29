"use client";

import { ExportButton } from "@/components/header/ExportButton";
import { formatCurrency, formatCurrencyCompact, formatMonthLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ScenarioResult } from "./useScenarios";
import { useT } from "@/i18n/locale";

function Row({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/60 py-1 last:border-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("text-sm font-medium tabular-nums", bad && "text-red-600")}>{value}</dd>
    </div>
  );
}

/** Headline outcome of each scenario, side by side. */
export function ScenarioCards({ results, currency }: { results: ScenarioResult[]; currency: string }) {
  const t = useT();
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {results.map(({ id, label, color, calc, insights: i }) => {
        const when = (m: number | null) => (m === null ? t("not within the plan") : `M${m + 1} · ${formatMonthLabel(calc.months[m])}`);
        return (
          <section key={id} className={cn("rounded-xl border bg-card p-4 shadow-xs", id === "base" && "ring-1 ring-series-1/40")}>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <span className="inline-block size-2.5 rounded-full" style={{ background: color }} /> {t(label)}
            </h3>
            <p className="text-[11px] text-muted-foreground">{t("Cash at end of plan")}</p>
            <p className={cn("mb-2 text-2xl font-semibold tabular-nums", i.endingCash < 0 && "text-red-600")} title={formatCurrency(i.endingCash, currency)}>
              {formatCurrencyCompact(i.endingCash, currency)}
            </p>
            <dl>
              <Row label={t("{n}-year revenue", { n: i.years })} value={formatCurrencyCompact(i.totalRevenue, currency)} />
              <Row label={t("{n}-year EBITDA", { n: i.years })} value={formatCurrencyCompact(i.totalEbitda, currency)} bad={i.totalEbitda < 0} />
              <Row label={t("Lowest cash")} value={`${formatCurrencyCompact(i.minCash, currency)} · ${formatMonthLabel(calc.months[i.minCashMonth])}`} bad={i.minCash < 0} />
              <Row label={t("Funding needed")} value={i.fundingNeed > 0 ? formatCurrencyCompact(i.fundingNeed, currency) : "None"} bad={i.fundingNeed > 0} />
              <Row label={t("Profitable (EBITDA) from")} value={when(i.sustainedProfitMonth)} bad={i.sustainedProfitMonth === null} />
            </dl>
            <div className="mt-3">
              <ExportButton scenario={id} variant="outline" label={t(`Export ${label.toLowerCase()} (.xlsx)`)} />
            </div>
          </section>
        );
      })}
    </div>
  );
}
