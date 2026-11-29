"use client";

import { Loader2, Sparkles } from "lucide-react";
import { AUDIT_METRICS, type AuditLogEntry } from "@/engine/diffEngine";
import { narrateEntry } from "@/lib/auditNarrator";
import { formatDelta } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCopilotStore } from "@/store/useCopilotStore";
import { useT } from "@/i18n/locale";

const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" });

function ImpactGrid({ entry, currency }: { entry: AuditLogEntry; currency: string }) {
  const t = useT();
  const metrics = AUDIT_METRICS.filter((m) => entry.impacts.some((i) => i.metric === m.metric));
  if (metrics.length === 0) return <p className="text-xs text-muted-foreground">{t("No financial impact.")}</p>;
  // One column per model year (3–5), at least up to the last year that moved.
  const years = Array.from({ length: Math.max(3, ...entry.impacts.map((i) => i.year)) }, (_, i) => i + 1);
  return (
    <table className="text-xs tabular-nums">
      <thead>
        <tr className="text-muted-foreground">
          <th className="pe-4 text-start font-normal" />
          {years.map((y) => <th key={y} className="px-2 text-end font-normal">Y{y}</th>)}
        </tr>
      </thead>
      <tbody>
        {metrics.map(({ metric, label }) => (
          <tr key={metric}>
            <td className="pe-4 text-muted-foreground">{label}</td>
            {years.map((year) => {
              const impact = entry.impacts.find((i) => i.metric === metric && i.year === year);
              return (
                <td key={year} title={impact?.formatted}
                  className={cn("px-2 text-end", !impact && "text-muted-foreground/50",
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

/** The CFO note under an entry: the note itself, a loading line, or a retry link. */
function CfoNote({ entry }: { entry: AuditLogEntry }) {
  const t = useT();
  const status = useCopilotStore((s) => s.noteStatus[entry.id]);
  if (entry.note) {
    return (
      <p className="flex gap-1.5 rounded-md bg-violet-50 px-2 py-1.5 text-xs leading-relaxed text-violet-950 dark:bg-violet-950/40 dark:text-violet-100">
        <Sparkles className="mt-0.5 size-3.5 shrink-0 text-violet-500" aria-label={t("AI note")} />
        <span>{entry.note}</span>
      </p>
    );
  }
  if (status === "pending") {
    return (
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="size-3 animate-spin" /> {t("Writing CFO note…")}
      </p>
    );
  }
  if (status === "error" || status === "skipped") {
    return (
      <p className="text-xs text-muted-foreground">
        {status === "error" ? "CFO note unavailable." : "CFO note skipped (many changes at once)."}{" "}
        <button type="button" className="underline hover:text-foreground" onClick={() => narrateEntry(entry)}>
          {status === "error" ? t("Retry") : t("Explain this change")}
        </button>
      </p>
    );
  }
  return null;
}

export function AuditEntryCard({ entry, currency, latest }: { entry: AuditLogEntry; currency: string; latest: boolean }) {
  return (
    <li className={cn("space-y-1.5 px-3 py-2", latest && "bg-highlight/40")}>
      <div className="flex flex-wrap items-start gap-x-6 gap-y-1">
        <div className="min-w-48 flex-1">
          <p className="text-sm font-medium">{entry.actionLabel}</p>
          <p className="text-[11px] text-muted-foreground">
            {timeFormat.format(entry.timestamp)} · {entry.changedMetrics.length} line item
            {entry.changedMetrics.length === 1 ? "" : "s"} changed
          </p>
        </div>
        <ImpactGrid entry={entry} currency={currency} />
      </div>
      <CfoNote entry={entry} />
      {entry.filledGaps && entry.filledGaps.length > 0 && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer select-none">Assumptions filled by AI ({entry.filledGaps.length})</summary>
          <ul className="mt-1 list-disc space-y-0.5 ps-5">
            {entry.filledGaps.map((g, i) => <li key={i}>{g}</li>)}
          </ul>
        </details>
      )}
    </li>
  );
}
