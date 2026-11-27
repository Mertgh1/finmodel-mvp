"use client";

import { ChartLine, RotateCcw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useModelStore } from "@/store/useModelStore";
import { useUiStore } from "@/store/useUiStore";
import { ConfigPills } from "./ConfigPills";
import { ExportButton } from "./ExportButton";
import { FileMenu } from "./FileMenu";

export function WorkspaceHeader() {
  const canUndo = useModelStore((s) => s.history.length > 0);
  const undoLabel = useModelStore((s) => s.historyLabels.at(-1));
  const undo = useModelStore((s) => s.undo);
  const resetToDefault = useModelStore((s) => s.resetToDefault);
  // The model's own settings are irrelevant while answering the setup questions.
  const onSetup = useUiStore((s) => s.page === "setup");
  const businessName = useModelStore((s) => s.state.business.name);
  const months = useModelStore((s) => s.calculated.months.length);

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-card px-4 py-2.5">
      <div className="flex items-center gap-2">
        <div className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <ChartLine className="size-4" />
        </div>
        <div className="leading-tight">
          <h1 className="text-sm font-semibold">FinModel</h1>
          <p className="text-[11px] text-muted-foreground">{businessName ? `${businessName} · ` : ""}Live 3-statement model · {months} months</p>
        </div>
      </div>
      {!onSetup && <ConfigPills />}
      <div className="ml-auto flex items-center gap-1.5">
        <Button variant="outline" size="sm" onClick={undo} disabled={!canUndo}
          title={undoLabel ? `Undo: ${undoLabel}` : "Nothing to undo"}>
          <Undo2 /> Undo
        </Button>
        <Button variant="outline" size="sm" onClick={resetToDefault} title="Restore the seed model (undoable)">
          <RotateCcw /> Reset
        </Button>
        <FileMenu />
        <ExportButton />
      </div>
    </header>
  );
}
