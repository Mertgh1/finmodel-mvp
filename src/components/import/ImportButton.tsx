"use client";

import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/locale";
import { useUiStore } from "@/store/useUiStore";

/** Shortcut on input pages: import this list from the filled data template. */
export function ImportButton({ focus }: { focus: string }) {
  const t = useT();
  return (
    <Button variant="outline" onClick={() => useUiStore.getState().openImport(focus)} title={t("Data → Download data template, fill it, then import it here")}>
      <FileUp /> {t("Import from Excel")}
    </Button>
  );
}
