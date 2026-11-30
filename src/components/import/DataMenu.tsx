"use client";

import { Download, FileUp, Sheet } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/i18n/locale";
import { downloadBlob } from "@/lib/download";
import { useModelStore } from "@/store/useModelStore";
import { useUiStore } from "@/store/useUiStore";

/** Download the fill-in data template (pre-filled with this model) or import a filled one. */
export function DataMenu() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    const { templateBlob } = await import("@/import/template");
    const { TEMPLATE_FILENAME } = await import("@/import/spec");
    downloadBlob(await templateBlob(useModelStore.getState().state), TEMPLATE_FILENAME);
    setBusy(false);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm"><Sheet /> {t("Data")}</Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-1 p-2">
        <button type="button" onClick={download} disabled={busy}
          className="flex w-full items-start gap-3 rounded-lg p-2.5 text-start hover:bg-muted disabled:opacity-60">
          <Download className="mt-0.5 size-4 text-primary" />
          <span>
            <span className="block text-sm font-medium">{t("Download data template")}</span>
            <span className="block text-xs text-muted-foreground">{t("Excel form with all your lists, already filled with this model. Edit it in Excel.")}</span>
          </span>
        </button>
        <button type="button" onClick={() => { setOpen(false); useUiStore.getState().openImport(); }}
          className="flex w-full items-start gap-3 rounded-lg p-2.5 text-start hover:bg-muted">
          <FileUp className="mt-0.5 size-4 text-primary" />
          <span>
            <span className="block text-sm font-medium">{t("Import filled template")}</span>
            <span className="block text-xs text-muted-foreground">{t("Check the changes first, then apply them as one step you can undo.")}</span>
          </span>
        </button>
      </PopoverContent>
    </Popover>
  );
}
