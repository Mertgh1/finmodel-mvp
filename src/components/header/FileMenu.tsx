"use client";

import { FolderOpen, Save } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/download";
import { modelFromFileText, modelToFile } from "@/lib/persistence";
import { useModelStore } from "@/store/useModelStore";
import { useUiStore } from "@/store/useUiStore";
import { useT } from "@/i18n/locale";

/** Save the model to a .json file and open it again later (work is also kept in this browser). */
export function FileMenu() {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const loadModel = useModelStore((s) => s.loadModel);
  const setPage = useUiStore((s) => s.setPage);

  const save = () => {
    const { state } = useModelStore.getState();
    const name = (state.business.name || "model").replace(/[^\w-]+/g, "_");
    downloadBlob(modelToFile(state), `${name}.finmodel.json`);
  };

  const open = async (file: File | undefined) => {
    if (!file) return;
    const res = modelFromFileText(await file.text());
    if (!res.ok) return setError(res.error);
    setError(null);
    if (loadModel(res.state, `Opened model file ${file.name}`)) setPage("dashboard");
  };

  return (
    <div className="flex items-center gap-1.5">
      <Button variant="outline" size="sm" onClick={save} title={t("Download this model as a file you can open later")}>
        <Save /> {t("Save file")}
      </Button>
      <Button variant="outline" size="sm" onClick={() => input.current?.click()} title={t("Open a saved .finmodel.json file (undoable)")}>
        <FolderOpen /> {t("Open")}
      </Button>
      <input ref={input} type="file" accept=".json,application/json" className="hidden" aria-label="Open model file"
        onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} />
      {error && <span className="max-w-48 truncate text-xs text-red-600" role="alert" title={error}>{error}</span>}
    </div>
  );
}
