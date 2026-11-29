"use client";

import { RotateCcw, Undo2 } from "lucide-react";
import { BalanceBadge } from "@/components/model/BalanceBadge";
import { Button } from "@/components/ui/button";
import { maxAbs } from "@/engine/annualSummary";
import { BALANCE_TOLERANCE } from "@/engine/kpis";
import { PAGES, useUiStore } from "@/store/useUiStore";
import { useModelStore } from "@/store/useModelStore";
import { ConfigPills } from "./ConfigPills";
import { ExportButton } from "./ExportButton";
import { FileMenu } from "./FileMenu";

/** Toolbar: page title, model frame, balance status, undo and file actions. */
export function WorkspaceHeader() {
  const page = useUiStore((s) => s.page);
  const canUndo = useModelStore((s) => s.history.length > 0);
  const undoLabel = useModelStore((s) => s.historyLabels.at(-1));
  const undo = useModelStore((s) => s.undo);
  const resetToDefault = useModelStore((s) => s.resetToDefault);
  const diff = useModelStore((s) => maxAbs(s.calculated.balanceSheet.balanceCheck));
  const currency = useModelStore((s) => s.state.config.currency);
  const title = PAGES.find((p) => p.id === page)?.label ?? "";

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center gap-x-3 gap-y-2 border-b bg-background/80 px-5 py-2.5 backdrop-blur-xl">
      <h1 className="text-[17px] font-semibold">{title}</h1>
      {page !== "setup" && <ConfigPills />}
      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        {page !== "setup" && <BalanceBadge isBalanced={diff < BALANCE_TOLERANCE} maxDiff={diff} currency={currency} />}
        <Button variant="ghost" size="sm" onClick={undo} disabled={!canUndo} title={undoLabel ? `Undo: ${undoLabel}` : "Nothing to undo"}>
          <Undo2 /> Undo
        </Button>
        <Button variant="ghost" size="sm" onClick={resetToDefault} title="Restore the example model (undoable)">
          <RotateCcw /> Example
        </Button>
        <FileMenu />
        <ExportButton />
      </div>
    </header>
  );
}
