"use client";

import { useMemo } from "react";
import { computeKpis } from "@/engine/kpis";
import { formatCurrency, formatCurrencyCompact, formatMonthLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useModelStore } from "@/store/useModelStore";
import { BalanceBadge } from "./BalanceBadge";
import { useT } from "@/i18n/locale";

function Kpi({ label, value, title, sub, negative, subNegative }: {
  label: string; value: string; title: string; sub?: string; negative?: boolean; subNegative?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-2xl border bg-card px-4 py-3 shadow-sm">
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      <p className={cn("truncate text-xl font-semibold tabular-nums", negative && "text-red-600")} title={title}>
        {value}
      </p>
      {sub && <p className={cn("truncate text-[11px]", subNegative ? "font-medium text-red-600" : "text-muted-foreground")}>{sub}</p>}
    </div>
  );
}

export function KpiStrip() {
  const calculated = useModelStore((s) => s.calculated);
  const currency = useModelStore((s) => s.state.config.currency);
  const k = useMemo(() => computeKpis(calculated), [calculated]);
  const t = useT();

  return (
    <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
      <Kpi label={t("{n}-Year Total Revenue", { n: k.years })} value={formatCurrencyCompact(k.threeYearRevenue, currency)}
        title={formatCurrency(k.threeYearRevenue, currency)} />
      <Kpi label={t("{n}-Year EBITDA", { n: k.years })} value={formatCurrencyCompact(k.threeYearEbitda, currency)}
        title={formatCurrency(k.threeYearEbitda, currency)} negative={k.threeYearEbitda < 0} />
      <Kpi label={t("Year {n} Ending Cash", { n: k.years })} value={formatCurrencyCompact(k.finalEndingCash, currency)}
        title={formatCurrency(k.finalEndingCash, currency)} negative={k.finalEndingCash < 0}
        subNegative={k.minCash < 0}
        sub={`${k.minCash < 0 ? t("Cash goes negative") : t("Low point")} ${formatCurrency(k.minCash, currency)} · ${formatMonthLabel(calculated.months[k.minCashMonth])}`} />
      <div className="flex min-w-0 flex-col justify-center gap-1 rounded-2xl border bg-card px-4 py-3 shadow-sm">
        <p className="text-xs text-muted-foreground">{t("Balance Sheet Check")}</p>
        <BalanceBadge isBalanced={k.isBalanced} maxDiff={k.maxBalanceDiff} currency={currency} />
      </div>
    </div>
  );
}
