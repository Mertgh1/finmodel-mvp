"use client";

import { FileSpreadsheet, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EXPORT_FILENAME as FILENAME } from "@/export/constants";
import { downloadBlob } from "@/lib/download";
import { useModelStore } from "@/store/useModelStore";

/** Compiles the live model to a formula-preserving .xlsx and downloads it. */
export function ExportButton() {
  const [status, setStatus] = useState<"idle" | "exporting" | "error">("idle");

  const onExport = async () => {
    setStatus("exporting");
    try {
      // ExcelJS is ~1 MB: load the compiler only when someone actually exports.
      const { exportModelToExcel } = await import("@/export/exportToExcel");
      const { state, calculated } = useModelStore.getState();
      downloadBlob(await exportModelToExcel(state, calculated), FILENAME);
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
      variant={status === "error" ? "destructive" : "default"}
      title={status === "error" ? "Export failed — click to retry" : `Download ${FILENAME} (live formulas)`}
    >
      {exporting ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />}
      {exporting ? "Exporting…" : status === "error" ? "Export failed — retry" : "Export Excel (.xlsx)"}
    </Button>
  );
}
