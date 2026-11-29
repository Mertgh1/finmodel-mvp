"use client";

import { PageShell } from "@/components/shell/PageShell";
import { KpiStrip } from "./KpiStrip";
import { ModelSheet } from "./sheet/ModelSheet";
import { StatementPanel } from "./StatementPanel";
import { useT } from "@/i18n/locale";

/** Statements across the full window: income, balance sheet, cash flow, cash in/out, units, assets & debt. */
export function StatementsPage() {
  return (
    <PageShell wide className="flex flex-col">
      <KpiStrip />
      <StatementPanel className="h-[calc(100dvh-14rem)] min-h-[28rem]" />
    </PageShell>
  );
}

/** The whole model as one spreadsheet: every rule (editable by month) and the line it drives. */
export function SheetPage() {
  const t = useT();
  return (
    <PageShell wide intro={t("Blue cells are inputs: click any month to type a one-off value (● marks it); the rule continues around it. Black rows are results.")}>
      <div className="h-[calc(100dvh-11rem)] min-h-[28rem] overflow-auto rounded-2xl border bg-card shadow-sm">
        <ModelSheet />
      </div>
    </PageShell>
  );
}
