"use client";

import type * as React from "react";
import { useMemo } from "react";
import { LineChart } from "@/components/charts/LineChart";
import { useScenarioResults } from "@/components/scenarios/useScenarios";
import { costStructure } from "@/engine/insights";
import { formatCurrencyCompact, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useModelStore } from "@/store/useModelStore";
import { BlindSpots } from "./BlindSpots";
import { HeadlineSummary } from "./HeadlineSummary";
import { useT } from "@/i18n/locale";

function Panel({ title, sub, children, className }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-3 rounded-xl border bg-card p-4 shadow-xs", className)}>
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
      {children}
    </section>
  );
}

const STREAM_COLORS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--series-${n})`);

/** Results of the base case in words and charts, plus the blind-spot review. */
export function AnalysisPage() {
  const t = useT();
  const results = useScenarioResults();
  const worst = results.find((r) => r.id === "worst")!;
  const base = results.find((r) => r.id === "base")!;
  const state = useModelStore((s) => s.state);
  const currency = state.config.currency;
  const fmt = (v: number) => formatCurrencyCompact(v, currency);
  const is = base.calc.incomeStatement;
  const structure = useMemo(() => costStructure(base.calc), [base.calc]);

  // Colour follows the stream (its position in the model), never its rank; 8 slots max.
  const streams = base.calc.schedules.revenue.byDriver
    .map((l, i) => ({ id: l.id, label: l.name, values: l.revenue, color: STREAM_COLORS[i % 8], enabled: l.enabled }))
    .filter((l) => l.enabled);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 p-4 md:p-6">
      <header>
        <h2 className="text-xl font-semibold">Analysis &amp; review{state.business.name ? `: ${state.business.name}` : ""}</h2>
        <p className="text-sm text-muted-foreground">{t("What the base case says, how it is built up, and what to challenge before you rely on it.")}</p>
      </header>

      <HeadlineSummary base={base} worst={worst} currency={currency} />

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={t("Revenue by stream")} sub={t("Monthly revenue of each stream, from its own growth rule.")}>
          <LineChart ariaLabel={t("Monthly revenue by stream")} months={base.calc.months} format={fmt} series={streams} />
        </Panel>
        <Panel title={t("Revenue, EBITDA and net income")} sub={t("When the business starts making money, month by month.")}>
          <LineChart ariaLabel="Monthly revenue, EBITDA and net income" months={base.calc.months} format={fmt} series={[
            { id: "rev", label: "Revenue", values: is.totalRevenue, color: "var(--series-1)" },
            { id: "ebitda", label: "EBITDA", values: is.ebitda, color: "var(--series-2)" },
            { id: "ni", label: "Net income", values: is.netIncome, color: "var(--series-3)" },
          ]} />
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-[2fr_3fr]">
        <Panel title={t("Cost structure and margins")} sub={t("Each line as a share of that year's revenue.")}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead><tr className="text-xs text-muted-foreground"><th className="text-start font-normal" />
                {base.insights.revenueByYear.map((_, y) => <th key={y} className="px-2 text-end font-normal">Year {y + 1}</th>)}</tr></thead>
              <tbody>
                {structure.map((r) => (
                  <tr key={r.key} className={cn("border-t border-border/60", r.strong && "font-semibold")}>
                    <td className="py-1.5 pe-2 text-xs">{r.label}</td>
                    {r.values.map((v, y) => <td key={y} className={cn("px-2 py-1.5 text-end", v < 0 && "text-red-600")}>{formatPercent(v, 0)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title={t("Blind spots to think about")} sub={t("Built-in checks of the base and worst cases; ask AI for a business-specific review.")}>
          <BlindSpots base={base} worst={worst} />
        </Panel>
      </div>
    </div>
  );
}
