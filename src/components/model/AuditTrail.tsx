"use client";

import { History } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCopilotStore } from "@/store/useCopilotStore";
import { useModelStore } from "@/store/useModelStore";
import { AuditEntryCard } from "./AuditEntryCard";
import { useT } from "@/i18n/locale";

export function AuditTrail({ className }: { className?: string }) {
  const t = useT();
  const auditLog = useModelStore((s) => s.auditLog);
  const currency = useModelStore((s) => s.state.config.currency);
  const lastError = useModelStore((s) => s.lastError);
  const aiAvailable = useCopilotStore((s) => s.aiAvailable);

  return (
    <div className={cn("flex h-72 shrink-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-sm", className)}>
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <History className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">{t("Audit trail")}</h2>
        <span className="text-xs text-muted-foreground">{auditLog.length} change{auditLog.length === 1 ? "" : "s"}</span>
        {aiAvailable === false && (
          <span className="text-[11px] text-muted-foreground" title={t("Set ANTHROPIC_API_KEY on the server to enable AI notes")}>
            {t("· AI notes off (no API key)")}
          </span>
        )}
        {lastError && <span className="ms-auto truncate text-xs text-red-600" role="alert">{lastError}</span>}
      </div>
      <ol className="min-h-0 flex-1 divide-y overflow-y-auto">
        {auditLog.length === 0 && (
          <li className="p-4 text-sm text-muted-foreground">
            {t("Edit any assumption to see its impact by year on Revenue, EBITDA, Net Income and Ending Cash.")}
          </li>
        )}
        {auditLog.map((entry, i) => (
          <AuditEntryCard key={entry.id} entry={entry} currency={currency} latest={i === 0} />
        ))}
      </ol>
    </div>
  );
}
