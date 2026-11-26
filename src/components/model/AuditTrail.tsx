"use client";

import { History } from "lucide-react";
import { AUDIT_METRICS, type AuditLogEntry } from "@/engine/diffEngine";
import { formatDelta } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useModelStore } from "@/store/useModelStore";

const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" });

function ImpactGrid({ entry, currency }: { entry: AuditLogEntry; currency: string }) {
  const metrics = AUDIT_METRICS.filter((m) => entry.impacts.some((i) => i.metric === m.metric));
  if (metrics.length === 0) {
    return <p className="text-xs text-muted-foreground">No financial impact.</p>;
  }
  return (
    <table className="text-xs tabular-nums">
      <thead>
        <tr className="text-muted-foreground">
          <th className="pr-4 text-left font-normal" />
          {[1, 2, 3].map((y) => <th key={y} className="px-2 text-right font-normal">Y{y}</th>)}
        </tr>
      </thead>
      <tbody>
        {metrics.map(({ metric, label }) => (
          <tr key={metric}>
            <td className="pr-4 text-muted-foreground">{label}</td>
            {([1, 2, 3] as const).map((year) => {
              const impact = entry.impacts.find((i) => i.metric === metric && i.year === year);
              return (
                <td key={year} title={impact?.formatted}
                  className={cn("px-2 text-right", !impact && "text-muted-foreground/50",
                    impact && (impact.delta > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"))}>
                  {impact ? formatDelta(impact.delta, currency) : "—"}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AuditTrail() {
  const auditLog = useModelStore((s) => s.auditLog);
  const currency = useModelStore((s) => s.state.config.currency);
  const lastError = useModelStore((s) => s.lastError);

  return (
    <div className="flex h-64 shrink-0 flex-col rounded-lg border bg-card shadow-xs">
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <History className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Audit Trail</h2>
        <span className="text-xs text-muted-foreground">{auditLog.length} change{auditLog.length === 1 ? "" : "s"}</span>
        {lastError && <span className="ml-auto truncate text-xs text-red-600" role="alert">{lastError}</span>}
      </div>
      <ol className="min-h-0 flex-1 divide-y overflow-y-auto">
        {auditLog.length === 0 && (
          <li className="p-4 text-sm text-muted-foreground">
            Edit any assumption to see its downstream Y1–Y3 impact on Revenue, EBITDA, Net Income and Ending Cash.
          </li>
        )}
        {auditLog.map((entry, i) => (
          <li key={entry.id} className={cn("flex flex-wrap items-start gap-x-6 gap-y-1 px-3 py-2", i === 0 && "bg-highlight/40")}>
            <div className="min-w-48 flex-1">
              <p className="text-sm font-medium">{entry.actionLabel}</p>
              <p className="text-[11px] text-muted-foreground">
                {timeFormat.format(entry.timestamp)} · {entry.changedMetrics.length} line item
                {entry.changedMetrics.length === 1 ? "" : "s"} changed
              </p>
            </div>
            <ImpactGrid entry={entry} currency={currency} />
          </li>
        ))}
      </ol>
    </div>
  );
}
