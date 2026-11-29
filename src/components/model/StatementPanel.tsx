"use client";

import { useMemo, useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buildStatementTable, STATEMENTS, type Period, type StatementId } from "@/engine/views";
import { useModelStore } from "@/store/useModelStore";
import { StatementTable } from "./StatementTable";
import { useT } from "@/i18n/locale";

const isStatement = (v: string): v is StatementId => STATEMENTS.some((s) => s.id === v);

/** Every statement, monthly or annual, in one full-height scrolling table with sticky headers. */
export function StatementPanel({ className }: { className?: string }) {
  const [statement, setStatement] = useState<StatementId>("income");
  const [period, setPeriod] = useState<Period>("annual");
  const t = useT();
  const calculated = useModelStore((s) => s.calculated);
  const currency = useModelStore((s) => s.state.config.currency);
  const lastChanged = useModelStore((s) => s.lastChangedMetrics);
  const flashKey = useModelStore((s) => s.auditLog[0]?.id ?? "initial");

  const table = useMemo(() => buildStatementTable(calculated, statement, period), [calculated, statement, period]);
  const highlighted = useMemo(() => new Set(lastChanged), [lastChanged]);
  const changedHere = table.rows.filter((r) => highlighted.has(r.key)).length;
  const years = calculated.months.length / 12;

  return (
    <div className={`flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-sm ${className ?? ""}`}>
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2.5">
        <Tabs value={statement} onValueChange={(v) => isStatement(v) && setStatement(v)}>
          <TabsList className="flex-wrap">
            {STATEMENTS.map((s) => <TabsTrigger key={s.id} value={s.id}>{s.title}</TabsTrigger>)}
          </TabsList>
        </Tabs>
        {changedHere > 0 && (
          <span className="text-xs text-warning">{t(changedHere === 1 ? "{n} line changed" : "{n} lines changed", { n: changedHere })}</span>
        )}
        <Tabs value={period} onValueChange={(v) => setPeriod(v === "monthly" ? "monthly" : "annual")} className="ms-auto">
          <TabsList>
            <TabsTrigger value="annual">{t("Annual")} · Y1–Y{years}</TabsTrigger>
            <TabsTrigger value="monthly">{t("Monthly")} · M1–M{calculated.months.length}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <StatementTable table={table} currency={currency} highlighted={highlighted} flashKey={flashKey} />
      </div>
    </div>
  );
}
