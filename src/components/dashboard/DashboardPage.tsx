"use client";

import { useMemo } from "react";
import { LineChart } from "@/components/charts/LineChart";
import { PageShell, Surface } from "@/components/shell/PageShell";
import { buildDashboard } from "@/engine/dashboard";
import { formatCurrencyCompact, formatMonthLabel, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useModelStore } from "@/store/useModelStore";
import { DriverTable, UnitBars, YearTable } from "./DashboardTables";

function Hero({ label, value, sub, bad }: { label: string; value: string; sub: string; bad?: boolean }) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.08)]">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={cn("mt-1.5 text-[28px] leading-none font-semibold tracking-tight tabular-nums", bad && "text-destructive")}>{value}</p>
      <p className="mt-2 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

/** Executive & investor view: headline numbers, trajectory, units and unit economics. */
export function DashboardPage() {
  const calc = useModelStore((s) => s.calculated);
  const state = useModelStore((s) => s.state);
  const d = useMemo(() => buildDashboard(calc), [calc]);
  const cur = state.config.currency;
  const money = (v: number) => formatCurrencyCompact(v, cur);
  const month = (m: number | null) => (m === null ? "Not within the plan" : `M${m + 1} · ${formatMonthLabel(calc.months[m])}`);
  const last = d.years.at(-1)!;
  const is = calc.incomeStatement;

  return (
    <PageShell wide className="max-w-[1600px]">
      <div>
        <p className="text-sm text-muted-foreground">{state.business.name || "Your business"} · {d.years.length}-year plan from {formatMonthLabel(calc.months[0])}</p>
        {state.business.description && <p className="mt-1 max-w-3xl text-sm">{state.business.description}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        <Hero label={`Revenue, year ${d.years.length}`} value={money(last.revenue)}
          sub={d.revenueCagr === null ? `${money(d.totalRevenue)} over the plan` : `${formatPercent(d.revenueCagr)} CAGR · ${money(d.totalRevenue)} total`} />
        <Hero label={`EBITDA, year ${d.years.length}`} value={money(last.ebitda)} bad={last.ebitda < 0} sub={`${formatPercent(last.ebitdaMargin)} margin`} />
        <Hero label="EBITDA breakeven" value={d.ebitdaBreakevenMonth === null ? "—" : `M${d.ebitdaBreakevenMonth + 1}`} sub={month(d.ebitdaBreakevenMonth)}
          bad={d.ebitdaBreakevenMonth === null} />
        <Hero label="Cash-flow positive" value={d.cashBreakevenMonth === null ? "—" : `M${d.cashBreakevenMonth + 1}`} sub={month(d.cashBreakevenMonth)}
          bad={d.cashBreakevenMonth === null} />
        <Hero label="Cash needed (max burn)" value={money(d.maxCashBurn)} sub={`Lowest cash ${money(d.minCash.value)} in ${month(d.minCash.month)}`}
          bad={d.minCash.value < 0} />
        <Hero label="Cash at the end" value={money(last.endingCash)} bad={last.endingCash < 0} sub={`${last.headcount.toFixed(1)} people on payroll`} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Surface title="Revenue and EBITDA" sub="Monthly">
          <LineChart ariaLabel="Monthly revenue and EBITDA" months={calc.months} format={money} series={[
            { id: "rev", label: "Revenue", values: is.totalRevenue, color: "var(--series-1)" },
            { id: "ebitda", label: "EBITDA", values: is.ebitda, color: "var(--series-3)" },
          ]} />
        </Surface>
        <Surface title="Cash in the bank" sub="Month-end balance">
          <LineChart ariaLabel="Monthly closing cash" months={calc.months} format={money} series={[
            { id: "cash", label: "Cash", values: calc.cashFlow.endingCash, color: "var(--series-1)" },
          ]} />
        </Surface>
      </div>
      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <YearTable d={d} currency={cur} />
        <UnitBars d={d} currency={cur} />
      </div>
      <DriverTable d={d} currency={cur} />
    </PageShell>
  );
}
