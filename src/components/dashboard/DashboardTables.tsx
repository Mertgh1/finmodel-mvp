"use client";

import { Surface } from "@/components/shell/PageShell";
import type { Dashboard } from "@/engine/dashboard";
import { formatCurrency, formatCurrencyCompact, formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

const neg = (v: number) => (v < 0 ? "text-destructive" : "");

/** Year-by-year KPIs for investors. */
export function YearTable({ d, currency }: { d: Dashboard; currency: string }) {
  const money = (v: number) => formatCurrencyCompact(v, currency);
  const rows: { label: string; cells: (string | [string, string])[] }[] = [
    { label: "Revenue", cells: d.years.map((y) => money(y.revenue)) },
    { label: "Growth", cells: d.years.map((y) => (y.growth === null ? "—" : formatPercent(y.growth))) },
    { label: "Gross margin", cells: d.years.map((y) => formatPercent(y.grossMargin)) },
    { label: "EBITDA", cells: d.years.map((y) => [money(y.ebitda), neg(y.ebitda)]) },
    { label: "EBITDA margin", cells: d.years.map((y) => [formatPercent(y.ebitdaMargin), neg(y.ebitdaMargin)]) },
    { label: "Net income", cells: d.years.map((y) => [money(y.netIncome), neg(y.netIncome)]) },
    { label: "Cash at year end", cells: d.years.map((y) => [money(y.endingCash), neg(y.endingCash)]) },
    { label: "Headcount", cells: d.years.map((y) => formatNumber(y.headcount, 1)) },
    { label: "Revenue per employee", cells: d.years.map((y) => money(y.revenuePerHead)) },
  ];
  return (
    <Surface title="Year by year" flush>
      <table className="w-full text-sm tabular-nums">
        <thead><tr className="border-b text-[11px] text-muted-foreground">
          <th className="px-5 py-2 text-left font-medium">Metric</th>
          {d.years.map((_, i) => <th key={i} className="px-5 py-2 text-right font-medium">Year {i + 1}</th>)}
        </tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-b border-border/60 last:border-0">
              <td className="px-5 py-2 text-muted-foreground">{r.label}</td>
              {r.cells.map((c, i) => {
                const [text, cls] = Array.isArray(c) ? c : [c, ""];
                return <td key={i} className={cn("px-5 py-2 text-right font-medium", cls)}>{text}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Surface>
  );
}

/** Revenue share and profitability of each business unit. */
export function UnitBars({ d, currency }: { d: Dashboard; currency: string }) {
  return (
    <Surface title="Business units" sub="Share of total revenue and EBITDA over the plan">
      <div className="space-y-3">
        {d.units.map((u) => (
          <div key={u.id}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">{u.name}{u.central && <span className="ml-1 text-xs text-muted-foreground">(central)</span>}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatCurrencyCompact(u.revenue, currency)} · EBITDA <span className={neg(u.ebitda)}>{formatCurrencyCompact(u.ebitda, currency)}</span>
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-[var(--series-1)]" style={{ width: `${Math.max(0, u.share) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </Surface>
  );
}

/** Unit economics of each revenue driver. */
export function DriverTable({ d, currency }: { d: Dashboard; currency: string }) {
  return (
    <Surface title="Unit economics by driver" flush>
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead><tr className="border-b text-[11px] text-muted-foreground">
            {["Driver", "Type", "Revenue", "Gross margin", "Avg price / unit", "Gross profit / unit"].map((h, i) => (
              <th key={h} className={cn("px-5 py-2 font-medium", i < 2 ? "text-left" : "text-right")}>{h}</th>
            ))}
          </tr></thead>
          <tbody>
            {d.drivers.map((x) => (
              <tr key={x.id} className="border-b border-border/60 last:border-0">
                <td className="px-5 py-2 font-medium">{x.name}</td>
                <td className="px-5 py-2 text-muted-foreground capitalize">{x.offering}</td>
                <td className="px-5 py-2 text-right">{formatCurrencyCompact(x.revenue, currency)}</td>
                <td className={cn("px-5 py-2 text-right", neg(x.grossMargin))}>{formatPercent(x.grossMargin)}</td>
                <td className="px-5 py-2 text-right">{x.pricePerUnit === null ? "—" : formatCurrency(x.pricePerUnit, currency, 2)}</td>
                <td className="px-5 py-2 text-right">{x.profitPerUnit === null ? "—" : formatCurrency(x.profitPerUnit, currency, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Surface>
  );
}
