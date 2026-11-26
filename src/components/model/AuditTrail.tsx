"use client";

import { History } from "lucide-react";
import { useEffect } from "react";
import { startAuditNarrator } from "@/lib/auditNarrator";
import { useCopilotStore } from "@/store/useCopilotStore";
import { useModelStore } from "@/store/useModelStore";
import { AuditEntryCard } from "./AuditEntryCard";

export function AuditTrail() {
  const auditLog = useModelStore((s) => s.auditLog);
  const currency = useModelStore((s) => s.state.config.currency);
  const lastError = useModelStore((s) => s.lastError);
  const aiAvailable = useCopilotStore((s) => s.aiAvailable);

  // Explain each new change in plain English in the background.
  useEffect(() => startAuditNarrator(), []);

  return (
    <div className="flex h-72 shrink-0 flex-col rounded-lg border bg-card shadow-xs">
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <History className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Audit Trail</h2>
        <span className="text-xs text-muted-foreground">{auditLog.length} change{auditLog.length === 1 ? "" : "s"}</span>
        {aiAvailable === false && (
          <span className="text-[11px] text-muted-foreground" title="Set ANTHROPIC_API_KEY on the server to enable AI notes">
            · AI notes off (no API key)
          </span>
        )}
        {lastError && <span className="ml-auto truncate text-xs text-red-600" role="alert">{lastError}</span>}
      </div>
      <ol className="min-h-0 flex-1 divide-y overflow-y-auto">
        {auditLog.length === 0 && (
          <li className="p-4 text-sm text-muted-foreground">
            Edit any assumption to see its downstream Y1–Y3 impact on Revenue, EBITDA, Net Income and Ending Cash.
          </li>
        )}
        {auditLog.map((entry, i) => (
          <AuditEntryCard key={entry.id} entry={entry} currency={currency} latest={i === 0} />
        ))}
      </ol>
    </div>
  );
}
