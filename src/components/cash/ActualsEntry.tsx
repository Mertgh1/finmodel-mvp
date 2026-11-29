"use client";

import { OptionalNumberField } from "@/components/fields/OptionalNumberField";
import { Surface } from "@/components/shell/PageShell";
import { useCurrencySymbol } from "@/components/studio/useCurrencySymbol";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { CASH_LINES } from "@/engine/cashDirect";
import type { CashMonitorMonth } from "@/engine/cashMonitor";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useModelStore } from "@/store/useModelStore";
import { useT } from "@/i18n/locale";

/** Record what actually happened in one month, line by line, against the plan. */
export function ActualsEntry({ month, data, onMonth }: { month: number; data: CashMonitorMonth; onMonth: (m: number) => void }) {
  const t = useT();
  const setActual = useModelStore((s) => s.setCashActual);
  const setClosing = useModelStore((s) => s.setActualClosingCash);
  const cur = useModelStore((s) => s.state.config.currency);
  const sym = useCurrencySymbol();
  const groups = [
    { label: t("Cash in"), lines: CASH_LINES.filter((l) => l.sign === 1) },
    { label: t("Cash out"), lines: CASH_LINES.filter((l) => l.sign === -1) },
  ];
  return (
    <Surface title={t("Record actuals")} sub={t("Type what really came in and went out. Lines you leave blank are assumed to have gone to plan.")}
      actions={<MonthSelect aria-label="Month to record" className="w-44" value={month} onChange={onMonth} />}>
      <div className="grid gap-5 lg:grid-cols-2">
        {groups.map((g) => (
          <table key={g.label} className="w-full text-sm">
            <thead>
              <tr className="text-[11px] text-muted-foreground">
                <th className="pb-1 text-start font-medium">{g.label}</th>
                <th className="pb-1 text-end font-medium">{t("Plan")}</th>
                <th className="w-36 pb-1 text-end font-medium">{t("Actual")}</th>
                <th className="pb-1 text-end font-medium">{t("Variance")}</th>
              </tr>
            </thead>
            <tbody>
              {g.lines.map((l) => {
                const actual = data.actual[l.id];
                const variance = data.lineVariance[l.id];
                return (
                  <tr key={l.id} className="border-t">
                    <td className="py-1.5 pe-2">{t(l.label)}</td>
                    <td className="py-1.5 text-end text-muted-foreground tabular-nums">{formatCurrency(data.plan[l.id], cur)}</td>
                    <td className="py-1"><OptionalNumberField aria-label={`Actual ${l.label}`} prefix={sym} placeholder="—" value={actual}
                      onCommit={(v) => setActual(month, l.id, v)} /></td>
                    <td className={cn("py-1.5 text-end tabular-nums", variance !== null && (variance < 0 ? "text-destructive" : "text-success"))}>
                      {variance === null ? "" : formatCurrency(variance, cur)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-muted/60 p-3">
        <div className="flex-1">
          <p className="text-sm font-medium">{t("Bank balance at month end")}</p>
          <p className="text-xs text-muted-foreground">{t("Optional. When entered, the forecast restarts from this real balance.")}</p>
        </div>
        <OptionalNumberField aria-label="Actual closing cash" className="w-44" prefix={sym} placeholder={formatCurrency(data.forecastClosing, cur)}
          value={data.enteredClosing} onCommit={(v) => setClosing(month, v)} />
      </div>
    </Surface>
  );
}
