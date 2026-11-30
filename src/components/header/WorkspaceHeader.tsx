"use client";

import { Cloud, CloudOff, Loader2, RotateCcw, Undo2 } from "lucide-react";
import { LanguageToggle } from "@/i18n/LanguageToggle";
import { useT } from "@/i18n/locale";
import { useAuth } from "@/lib/supabase/useAuth";
import { useCloudStore } from "@/store/useCloudStore";
import { BalanceBadge } from "@/components/model/BalanceBadge";
import { Button } from "@/components/ui/button";
import { maxAbs } from "@/engine/annualSummary";
import { BALANCE_TOLERANCE } from "@/engine/kpis";
import { PAGES, useUiStore } from "@/store/useUiStore";
import { useModelStore } from "@/store/useModelStore";
import { ConfigPills } from "./ConfigPills";
import { ExportButton } from "./ExportButton";
import { DataMenu } from "@/components/import/DataMenu";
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
  const t = useT();
  const title = t(PAGES.find((p) => p.id === page)?.label ?? "");

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center gap-x-3 gap-y-2 border-b bg-background/80 px-5 py-2.5 backdrop-blur-xl">
      <h1 className="text-[17px] font-semibold">{title}</h1>
      {page !== "setup" && <ConfigPills />}
      <div className="ms-auto flex flex-wrap items-center gap-1.5">
        <SaveStatus />
        <LanguageToggle className="md:hidden" />
        {page !== "setup" && <BalanceBadge isBalanced={diff < BALANCE_TOLERANCE} maxDiff={diff} currency={currency} />}
        <Button variant="ghost" size="sm" onClick={undo} disabled={!canUndo} title={undoLabel ? `${t("Undo")}: ${undoLabel}` : t("Nothing to undo")}>
          <Undo2 /> {t("Undo")}
        </Button>
        <Button variant="ghost" size="sm" onClick={resetToDefault} title={t("Load the example model (undoable)")}>
          <RotateCcw /> {t("Example")}
        </Button>
        <DataMenu />
        <FileMenu />
        <ExportButton />
      </div>
    </header>
  );
}

/** Cloud save state for signed-in users. */
function SaveStatus() {
  const t = useT();
  const signedIn = useAuth((s) => s.user !== null);
  const status = useCloudStore((s) => s.status);
  const error = useCloudStore((s) => s.error);
  if (!signedIn) return null;
  if (status === "error") {
    return <span className="flex items-center gap-1 text-xs text-destructive" title={error ?? ""} role="alert"><CloudOff className="size-3.5" /> {t("Not saved")}</span>;
  }
  const busy = status === "saving" || status === "loading";
  return (
    <span className="flex items-center gap-1 text-xs text-muted-foreground" aria-live="polite">
      {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Cloud className="size-3.5" />}
      {busy ? t("Saving…") : t("Saved to your account")}
    </span>
  );
}
