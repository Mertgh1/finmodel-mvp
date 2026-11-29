"use client";

import { PageShell } from "@/components/shell/PageShell";
import { AuditTrail } from "./AuditTrail";
import { useT } from "@/i18n/locale";

/** Every change made to the model, newest first, with its impact by year. */
export function HistoryPage() {
  const t = useT();
  return (
    <PageShell intro={t("Each edit is recorded with what it changed in revenue, EBITDA, net income and cash, year by year. Undo steps back one change at a time.")}>
      <AuditTrail className="h-[calc(100dvh-11rem)] min-h-96" />
    </PageShell>
  );
}
