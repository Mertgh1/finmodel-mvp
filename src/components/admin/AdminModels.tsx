"use client";

import { Download, Trash2 } from "lucide-react";
import { Surface } from "@/components/shell/PageShell";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/locale";
import type { AdminModel } from "@/lib/admin";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const size = (b: number) => (b < 1024 ? `${b} B` : `${(b / 1024).toFixed(1)} KB`);

/** Every saved model across all accounts, newest first. */
export function AdminModels({ models, onDownload, onDelete }: {
  models: AdminModel[]; onDownload: (m: AdminModel) => void; onDelete: (m: AdminModel) => void;
}) {
  const t = useT();
  return (
    <Surface title={t("Models")} sub={t("{n} saved models", { n: models.length })} flush>
      <div className="max-h-[28rem] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card text-[11px] text-muted-foreground">
            <tr className="border-b">
              {["Model", "Owner", "Created", "Last saved", "Size", ""].map((h, i) => (
                <th key={i} className={`px-4 py-2 font-medium ${i < 2 ? "text-start" : "text-end"}`}>{h && t(h)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {models.map((m) => (
              <tr key={m.id} className="border-b border-border/60 hover:bg-muted/50">
                <td className="px-4 py-2 font-medium">{m.name}</td>
                <td className="px-4 py-2 text-muted-foreground" dir="ltr">{m.email}</td>
                <td className="px-4 py-2 text-end text-muted-foreground tabular-nums">{when(m.created_at)}</td>
                <td className="px-4 py-2 text-end text-muted-foreground tabular-nums">{when(m.updated_at)}</td>
                <td className="px-4 py-2 text-end tabular-nums">{size(m.size_bytes)}</td>
                <td className="px-4 py-2 text-end whitespace-nowrap">
                  <Button variant="ghost" size="icon-sm" aria-label={t("Download {name}", { name: m.name })} title={t("Download as a model file")} onClick={() => onDownload(m)}>
                    <Download />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={t("Delete {name}", { name: m.name })} onClick={() => onDelete(m)}>
                    <Trash2 className="text-destructive" />
                  </Button>
                </td>
              </tr>
            ))}
            {models.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">{t("No models saved yet.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </Surface>
  );
}
