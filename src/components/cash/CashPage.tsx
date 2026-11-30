"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useMemo, useState } from "react";
import { LineChart } from "@/components/charts/LineChart";
import { ImportButton } from "@/components/import/ImportButton";
import { PageShell, Surface } from "@/components/shell/PageShell";
import { buildCashMonitor } from "@/engine/cashMonitor";
import { formatCurrency, formatCurrencyCompact, formatMonthLabel, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useModelStore } from "@/store/useModelStore";
import { ActualsEntry } from "./ActualsEntry";
import { CashMonthTable } from "./CashMonthTable";
import { useT } from "@/i18n/locale";

function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tracking-tight tabular-nums", tone === "bad" && "text-destructive", tone === "good" && "text-success")}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Cash monitor: plan vs actuals by month, a re-forecast from the latest real balance, burn, runway and buffer alerts. */
export function CashPage() {
  const t = useT();
  const state = useModelStore((s) => s.state);
  const calc = useModelStore((s) => s.calculated);
  const mon = useMemo(() => buildCashMonitor(state, calc), [state, calc]);
  const s = mon.summary;
  const [month, setMonth] = useState(() => Math.min((s.lastActualMonth ?? -1) + 1, calc.months.length - 1));
  const cur = state.config.currency;
  const label = (m: number) => formatMonthLabel(calc.months[m]);
  const asOf = s.lastActualMonth === null ? t("Opening balance · no actuals yet") : t("End of {m}", { m: label(s.lastActualMonth) });
  const buffer = state.config.minCashBuffer;

  return (
    <PageShell wide actions={<ImportButton focus="actuals" />} intro={t("Track real cash against the plan. Record each month's actual receipts and payments (or just the bank balance); the forecast for the remaining months restarts from your latest real position.")}>
      {s.firstNegative !== null ? (
        <Alert tone="bad" text={t("Cash is forecast to run out in {m}. Add funding, slow hiring or cut costs before then.", { m: label(s.firstNegative) })} />
      ) : s.firstBelowBuffer !== null ? (
        <Alert tone="warn" text={t("Cash is forecast below your {b} buffer from {m}.", { b: formatCurrency(buffer, cur), m: label(s.firstBelowBuffer) })} />
      ) : (
        <Alert tone="good" text={t("Cash stays above your {b} buffer throughout the plan.", { b: formatCurrency(buffer, cur) })} />
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Tile label={t("Cash now")} value={formatCurrencyCompact(s.cashNow, cur)} sub={asOf} />
        <Tile label={t("Versus plan")} value={formatCurrencyCompact(s.varianceToPlan, cur)} tone={s.varianceToPlan < 0 ? "bad" : s.varianceToPlan > 0 ? "good" : undefined}
          sub={s.lastActualMonth === null ? t("Record actuals to compare") : t("Ahead (+) or behind (−) plan")} />
        <Tile label={s.monthlyNet < 0 ? t("Monthly burn") : t("Monthly cash generation")} value={formatCurrencyCompact(Math.abs(s.monthlyNet), cur)}
          sub={s.lastActualMonth === null ? t("Planned, first 3 months") : t("Average of last 3 actual months")} tone={s.monthlyNet < 0 ? "bad" : "good"} />
        <Tile label={t("Runway")} value={s.runwayMonths === null ? t("Self-funding") : t("{n} months", { n: formatNumber(s.runwayMonths, 1) })}
          sub={s.runwayMonths === null ? t("Not burning cash") : t("At the current burn rate")} tone={s.runwayMonths !== null && s.runwayMonths < 6 ? "bad" : undefined} />
        <Tile label={t("Lowest forecast cash")} value={formatCurrencyCompact(s.lowest.value, cur)} sub={label(s.lowest.month)}
          tone={s.lowest.value < buffer ? "bad" : undefined} />
      </div>
      <Surface title={t("Cash balance")} sub={t("Plan vs re-forecast (actuals so far, plan after), with your minimum buffer")}>
        <LineChart ariaLabel="Cash balance plan versus forecast" months={calc.months} format={(v) => formatCurrencyCompact(v, cur)} height={280}
          series={[
            { id: "plan", label: t("Plan"), values: mon.months.map((m) => m.planClosing), color: "var(--series-1)" },
            { id: "forecast", label: t("Forecast"), values: mon.months.map((m) => m.forecastClosing), color: "var(--series-2)" },
            { id: "buffer", label: t("Buffer"), values: mon.months.map(() => buffer), color: "var(--muted-foreground)" },
          ]} />
      </Surface>
      <ActualsEntry month={month} data={mon.months[month]} onMonth={setMonth} />
      <CashMonthTable monitor={mon} months={calc.months} currency={cur} onPick={setMonth} picked={month} />
    </PageShell>
  );
}

function Alert({ tone, text }: { tone: "good" | "warn" | "bad"; text: string }) {
  const Icon = tone === "good" ? CheckCircle2 : AlertTriangle;
  return (
    <div role={tone === "good" ? "status" : "alert"} className={cn("flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm",
      tone === "good" && "border-success/30 bg-success/10", tone === "warn" && "border-warning/30 bg-warning/10", tone === "bad" && "border-destructive/30 bg-destructive/10")}>
      <Icon className={cn("size-4", tone === "good" ? "text-success" : tone === "warn" ? "text-warning" : "text-destructive")} />
      {text}
    </div>
  );
}
