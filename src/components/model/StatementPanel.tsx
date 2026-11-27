"use client";

import { useMemo, useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buildStatementTable, STATEMENTS, type Period, type StatementId } from "@/engine/views";
import { useModelStore } from "@/store/useModelStore";
import { ModelSheet } from "./sheet/ModelSheet";
import { StatementTable } from "./StatementTable";

type View = StatementId | "sheet";
const isView = (v: string): v is View => v === "sheet" || STATEMENTS.some((s) => s.id === v);

export function StatementPanel() {
  const [view, setView] = useState<View>("sheet");
  const statement: StatementId = view === "sheet" ? "income" : view;
  const [period, setPeriod] = useState<Period>("annual");
  const calculated = useModelStore((s) => s.calculated);
  const currency = useModelStore((s) => s.state.config.currency);
  const lastChanged = useModelStore((s) => s.lastChangedMetrics);
  const flashKey = useModelStore((s) => s.auditLog[0]?.id ?? "initial");

  const table = useMemo(() => buildStatementTable(calculated, statement, period), [calculated, statement, period]);
  const highlighted = useMemo(() => new Set(lastChanged), [lastChanged]);
  const changedHere = view === "sheet" ? 0 : table.rows.filter((r) => highlighted.has(r.key)).length;
  const years = calculated.months.length / 12;

  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-lg border bg-card shadow-xs">
      <div className="flex flex-wrap items-center gap-2 border-b p-2">
        <Tabs value={view} onValueChange={(v) => isView(v) && setView(v)}>
          <TabsList>
            <TabsTrigger value="sheet">Model Sheet</TabsTrigger>
            {STATEMENTS.map((s) => (
              <TabsTrigger key={s.id} value={s.id}>{s.title}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {changedHere > 0 && (
          <span className="text-xs text-amber-700 dark:text-amber-400">
            {changedHere} line{changedHere === 1 ? "" : "s"} changed
          </span>
        )}
        {view === "sheet" ? (
          <span className="ml-auto text-xs text-muted-foreground">Monthly · {calculated.months.length} months</span>
        ) : (
          <Tabs value={period} onValueChange={(v) => setPeriod(v === "monthly" ? "monthly" : "annual")} className="ml-auto">
            <TabsList>
              <TabsTrigger value="annual">Annual (Y1–Y{years})</TabsTrigger>
              <TabsTrigger value="monthly">Monthly (M1–M{calculated.months.length})</TabsTrigger>
            </TabsList>
          </Tabs>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {view === "sheet"
          ? <ModelSheet />
          : <StatementTable table={table} currency={currency} highlighted={highlighted} flashKey={flashKey} />}
      </div>
    </div>
  );
}
