"use client";

import { Fragment } from "react";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ScenarioResult } from "./useScenarios";
import { useT } from "@/i18n/locale";

const METRICS = [
  { key: "revenueByYear", label: "Revenue" },
  { key: "ebitdaByYear", label: "EBITDA" },
  { key: "netIncomeByYear", label: "Net income" },
  { key: "endingCashByYear", label: "Cash at year end" },
] as const;

/** Year-by-year results for each scenario: the table view behind the chart. */
export function ScenarioYearTable({ results, currency }: { results: ScenarioResult[]; currency: string }) {
  const t = useT();
  const years = results[0].insights.years;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th className="py-1 text-start font-normal" />
            {Array.from({ length: years }, (_, y) => <th key={y} className="px-2 text-end font-normal">Year {y + 1}</th>)}
          </tr>
        </thead>
        <tbody>
          {METRICS.map((m) => (
            <Fragment key={m.key}>
              <tr><td colSpan={years + 1} className="pt-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t(m.label)}</td></tr>
              {results.map((r) => (
                <tr key={r.id} className={cn("border-t border-border/50", r.id === "base" && "font-medium")}>
                  <td className="py-1 pe-3 text-xs whitespace-nowrap">
                    <span className="me-1.5 inline-block size-2 rounded-full" style={{ background: r.color }} />{r.label}
                  </td>
                  {r.insights[m.key].map((v, y) => (
                    <td key={y} className={cn("px-2 py-1 text-end whitespace-nowrap", v < 0 && "text-red-600")}>{formatCurrency(v, currency)}</td>
                  ))}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
