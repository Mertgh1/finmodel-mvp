"use client";

import type * as React from "react";
import { LineChart } from "@/components/charts/LineChart";
import { formatCurrencyCompact } from "@/lib/format";
import { useModelStore } from "@/store/useModelStore";
import { LeverTable } from "./LeverTable";
import { ScenarioCards } from "./ScenarioCards";
import { ScenarioYearTable } from "./ScenarioYearTable";
import { SensitivityPanel } from "./SensitivityPanel";
import { useScenarioResults } from "./useScenarios";

function Panel({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4 shadow-xs">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
      {children}
    </section>
  );
}

/** Stress-test the plan: worst / base / best cases and one-at-a-time sensitivity. */
export function ScenariosPage() {
  const results = useScenarioResults();
  const currency = useModelStore((s) => s.state.config.currency);
  const months = results[1].calc.months;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 p-4 md:p-6">
      <header>
        <h2 className="text-xl font-semibold">Scenarios: how wrong can the plan be and still work?</h2>
        <p className="text-sm text-muted-foreground">
          Worst and best cases apply the adjustments below on top of your base-case rules, and the whole model is recalculated
          for each. Edit the base case on the input pages; edit what worst and best mean here.
        </p>
      </header>

      <ScenarioCards results={results} currency={currency} />

      <Panel title="Cash balance by month" sub="Where each scenario's cash goes; below zero means extra funding is needed.">
        <LineChart ariaLabel="Cash balance by month for worst, base and best cases" months={months}
          format={(v) => formatCurrencyCompact(v, currency)}
          series={results.map((r) => ({ id: r.id, label: r.label, color: r.color, values: r.calc.balanceSheet.cash }))} />
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Panel title="Year by year" sub="The numbers behind the chart.">
          <ScenarioYearTable results={results} currency={currency} />
        </Panel>
        <Panel title="What worst and best mean" sub="Adjustments applied to every rule of the base case.">
          <LeverTable />
        </Panel>
      </div>

      <Panel title="Sensitivity: which assumptions matter most"
        sub="Each input is moved down and up on its own while everything else stays at base.">
        <SensitivityPanel />
      </Panel>
    </div>
  );
}
