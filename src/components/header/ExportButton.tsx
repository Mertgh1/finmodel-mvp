"use client";

import { FileSpreadsheet, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { exportFilename } from "@/export/constants";
import { downloadBlob } from "@/lib/download";
import { useModelStore } from "@/store/useModelStore";
import type { ScenarioId } from "@/types/model";
import { useT } from "@/i18n/locale";

interface ExportButtonProps {
  /** Which scenario to export (default: the base case). */
  scenario?: ScenarioId;
  label?: string;
  variant?: "default" | "outline";
}

/** Compiles the model (or one scenario of it) to a formula-preserving .xlsx and downloads it. */
export function ExportButton({ scenario = "base", label, variant = "default" }: ExportButtonProps) {
  const t = useT();
  const months = useModelStore((s) => s.calculated.months.length);
  const FILENAME = exportFilename(months, scenario);
  const [status, setStatus] = useState<"idle" | "exporting" | "error">("idle");

  const onExport = async () => {
    setStatus("exporting");
    try {
      // ExcelJS is ~1 MB: load the compiler only when someone actually exports.
      const [{ exportModelToExcel }, { scenarioState }, { calculateModel }] = await Promise.all([
        import("@/export/exportToExcel"), import("@/engine/scenarios"), import("@/engine/calculateModel"),
      ]);
      const state = scenarioState(useModelStore.getState().state, scenario);
      downloadBlob(await exportModelToExcel(state, calculateModel(state)), FILENAME);
      setStatus("idle");
    } catch (err) {
      console.error("Excel export failed", err);
      setStatus("error");
    }
  };

  const exporting = status === "exporting";
  return (
    <Button
      size="sm"
      onClick={onExport}
      disabled={exporting}
      aria-busy={exporting}
      variant={status === "error" ? "destructive" : variant}
      title={status === "error" ? t("Export failed — click to retry") : t("Download {file} (live formulas)", { file: FILENAME })}
    >
      {exporting ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />}
      {exporting ? t("Exporting…") : status === "error" ? t("Export failed — retry") : label ?? t("Export Excel (.xlsx)")}
    </Button>
  );
}
