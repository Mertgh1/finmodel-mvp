"use client";

import { Check, ChevronsUpDown, Loader2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/i18n/locale";
import { useCloudStore } from "@/store/useCloudStore";
import { useModelStore } from "@/store/useModelStore";
import { useSetupStore } from "@/store/useSetupStore";
import { useUiStore } from "@/store/useUiStore";

/** "My models": switch between saved models, start a new one, delete one. */
export function ModelSwitcher() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { models, currentId, status } = useCloudStore();
  const name = useModelStore((s) => s.state.business.name) || t("Untitled model");
  const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  const startNew = async () => {
    setOpen(false);
    if (await useCloudStore.getState().create()) {
      useSetupStore.getState().reset();
      useUiStore.getState().setPage("setup");
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="flex w-full items-center gap-2 rounded-xl border bg-card/70 px-3 py-2 text-start hover:bg-card">
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] text-muted-foreground">{t("Model")}</span>
            <span className="block truncate text-[13px] font-medium">{name}</span>
          </span>
          {status === "loading" ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : <ChevronsUpDown className="size-4 text-muted-foreground" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-1.5">
        <p className="px-2 pt-1 pb-1.5 text-[11px] font-semibold text-muted-foreground">{t("My models")}</p>
        <ul className="max-h-72 overflow-y-auto">
          {models.map((m) => (
            <li key={m.id} className="group flex items-center gap-1 rounded-lg hover:bg-muted">
              <button type="button" className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-start"
                onClick={() => { setOpen(false); if (m.id !== currentId) useCloudStore.getState().open(m.id); }}>
                <Check className={`size-3.5 shrink-0 ${m.id === currentId ? "text-primary" : "invisible"}`} />
                <span className="min-w-0">
                  <span className="block truncate text-sm">{m.name}</span>
                  <span className="block text-[11px] text-muted-foreground" dir="ltr">{fmt(m.updatedAt)}</span>
                </span>
              </button>
              <Button variant="ghost" size="icon-sm" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100" aria-label={t("Delete {name}", { name: m.name })}
                onClick={() => { if (window.confirm(t("Delete \"{name}\"? This cannot be undone.", { name: m.name }))) useCloudStore.getState().remove(m.id); }}>
                <Trash2 className="text-muted-foreground" />
              </Button>
            </li>
          ))}
        </ul>
        <Button variant="ghost" size="sm" className="mt-1 w-full justify-start" onClick={startNew}>
          <Plus /> {t("New model")}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
