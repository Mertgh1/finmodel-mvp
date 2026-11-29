"use client";

import { Surface } from "@/components/shell/PageShell";
import type { CashMonitor } from "@/engine/cashMonitor";
import { formatCurrency, formatMonthLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Month-by-month: planned vs actual net flow, plan vs forecast closing cash, and status. */
export function CashMonthTable({ monitor, months, currency, onPick, picked }: {
  monitor: CashMonitor; months: string[]; currency: string; onPick: (m: number) => void; picked: number;
}) {
  const fmt = (v: number | null) => (v === null ? "—" : formatCurrency(v, currency));
  return (
    <Surface title="Month by month" sub="Click a month to record or edit its actuals" flush>
      <div className="max-h-[32rem] overflow-auto">
        <table className="w-full text-sm tabular-nums">
          <thead className="sticky top-0 bg-card text-[11px] text-muted-foreground">
            <tr className="border-b">
              {["Month", "Planned net", "Actual net", "Variance", "Plan closing", "Forecast closing", ""].map((h, i) => (
                <th key={i} className={cn("px-4 py-2 font-medium", i === 0 ? "text-left" : "text-right")}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {monitor.months.map((m) => (
              <tr key={m.month} onClick={() => onPick(m.month)}
                className={cn("cursor-pointer border-b border-border/60 hover:bg-muted/60", picked === m.month && "bg-accent/60")}>
                <td className="px-4 py-1.5">M{m.month + 1} · {formatMonthLabel(months[m.month])}</td>
                <td className="px-4 py-1.5 text-right text-muted-foreground">{fmt(m.planNet)}</td>
                <td className="px-4 py-1.5 text-right">{fmt(m.actualNet)}</td>
                <td className={cn("px-4 py-1.5 text-right", m.netVariance !== null && (m.netVariance < 0 ? "text-destructive" : "text-success"))}>
                  {m.netVariance === null ? "" : fmt(m.netVariance)}
                </td>
                <td className="px-4 py-1.5 text-right text-muted-foreground">{fmt(m.planClosing)}</td>
                <td className={cn("px-4 py-1.5 text-right font-medium", m.forecastClosing < 0 && "text-destructive")}>{fmt(m.forecastClosing)}</td>
                <td className="px-4 py-1.5 text-right text-xs">
                  {m.hasActual ? <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">Actual</span>
                    : m.belowBuffer ? <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-destructive">Below buffer</span> : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Surface>
  );
}
