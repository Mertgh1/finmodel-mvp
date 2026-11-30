"use client";

import { AlertTriangle, CheckCircle2, FileSpreadsheet, Loader2, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ImportChoice, ImportOutcome } from "@/import/apply";
import type { ReadResult } from "@/import/read";
import { useT } from "@/i18n/locale";
import { useModelStore } from "@/store/useModelStore";
import { useUiStore } from "@/store/useUiStore";

const CHOICES: { id: ImportChoice; label: string; sheet: "drivers" | "costs" | "payroll" | "assets" | "loans" | "actuals"; count: (s: ReturnType<typeof useModelStore.getState>["state"]) => number }[] = [
  { id: "drivers", label: "Revenue drivers (with where sold and direct costs)", sheet: "drivers", count: (s) => s.revenueDrivers.length },
  { id: "costs", label: "Costs", sheet: "costs", count: (s) => s.costDrivers.length },
  { id: "payroll", label: "Payroll", sheet: "payroll", count: (s) => s.payroll.length },
  { id: "assets", label: "Assets", sheet: "assets", count: (s) => s.assets.length },
  { id: "loans", label: "Loans", sheet: "loans", count: (s) => s.debtItems.length },
  { id: "actuals", label: "Cash actuals", sheet: "actuals", count: (s) => s.cashActuals.length },
];

/** Upload a filled template, review what each tab will replace and any problems, then apply as one undoable change. */
export function ImportDialog() {
  const t = useT();
  const focus = useUiStore((s) => s.importFocus);
  const close = useUiStore((s) => s.closeImport);
  const state = useModelStore((s) => s.state);
  const loadModel = useModelStore((s) => s.loadModel);
  const [file, setFile] = useState<string | null>(null);
  const [read, setRead] = useState<ReadResult | null>(null);
  const [chosen, setChosen] = useState<Set<ImportChoice>>(new Set());
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  if (focus === null) return null;

  const evaluate = async (r: ReadResult, choose: Set<ImportChoice>) => {
    const { applyImport } = await import("@/import/apply");
    setOutcome(applyImport(state, r, choose));
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    const [{ default: ExcelJS }, { readTemplate }] = await Promise.all([import("exceljs"), import("@/import/read")]);
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(await f.arrayBuffer());
    } catch {
      setBusy(false);
      setRead({ rows: {}, issues: [{ sheet: f.name, row: null, message: t("This file is not an Excel workbook (.xlsx).") }] });
      return;
    }
    const r = readTemplate(wb, state.config.startDate);
    const pick = new Set(CHOICES.filter((c) => (r.rows[c.sheet]?.length ?? 0) > 0 && (focus === "all" || focus === c.id)).map((c) => c.id));
    setFile(f.name);
    setRead(r);
    setChosen(pick);
    await evaluate(r, pick);
    setBusy(false);
  };
  const toggle = async (id: ImportChoice) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id); else next.add(id);
    setChosen(next);
    if (read) await evaluate(read, next);
  };
  const apply = () => {
    if (!outcome?.state) return;
    const names = CHOICES.filter((c) => chosen.has(c.id)).map((c) => c.label.split(" (")[0].toLowerCase()).join(", ");
    if (loadModel(outcome.state, `Imported from ${file}: ${names}`)) { reset(); close(); }
  };
  const reset = () => { setFile(null); setRead(null); setOutcome(null); setChosen(new Set()); };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={t("Import data")}>
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border bg-card p-6 shadow-2xl">
        <div className="mb-4 flex items-start gap-3">
          <FileSpreadsheet className="mt-1 size-5 text-primary" />
          <div className="flex-1">
            <h2 className="text-lg font-semibold">{t("Import data from Excel")}</h2>
            <p className="text-sm text-muted-foreground">{t("Use the data template (Data → Download data template). Each tab you import replaces that list.")}</p>
          </div>
          <Button variant="ghost" size="icon-sm" aria-label={t("Close")} onClick={() => { reset(); close(); }}><X /></Button>
        </div>
        {!read ? (
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-10 text-center hover:bg-muted/50">
            {busy ? <Loader2 className="size-6 animate-spin text-muted-foreground" /> : <FileSpreadsheet className="size-8 text-muted-foreground" />}
            <span className="text-sm font-medium">{t("Choose the filled template (.xlsx)")}</span>
            <input type="file" accept=".xlsx" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
        ) : (
          <div className="space-y-4">
            <p className="text-sm">{file}</p>
            <ul className="divide-y rounded-2xl border">
              {CHOICES.map((c) => {
                const n = read.rows[c.sheet]?.length ?? 0;
                return (
                  <li key={c.id} className="flex items-center gap-3 px-4 py-2.5">
                    <input type="checkbox" checked={chosen.has(c.id)} disabled={n === 0} onChange={() => void toggle(c.id)} aria-label={t(c.label)} />
                    <span className="flex-1 text-sm">{t(c.label)}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {n === 0 ? t("empty — kept as is") : t("{n} rows replace {m}", { n, m: c.count(state) })}
                    </span>
                  </li>
                );
              })}
            </ul>
            {outcome && outcome.issues.length > 0 && (
              <div role="alert" className="space-y-1 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
                <p className="flex items-center gap-2 font-medium text-destructive"><AlertTriangle className="size-4" /> {t("Fix these in the file, then import again:")}</p>
                <ul className="list-disc space-y-0.5 ps-5 text-xs">
                  {outcome.issues.slice(0, 15).map((i, k) => <li key={k}><b>{i.sheet}{i.row ? ` · ${t("row")} ${i.row}` : ""}:</b> {i.message}</li>)}
                </ul>
              </div>
            )}
            {outcome?.state && (
              <p className="flex items-center gap-2 text-sm text-success"><CheckCircle2 className="size-4" />
                {t("Ready to import.")} {outcome.newUnits.length > 0 && t("New business units: {names}.", { names: outcome.newUnits.join(", ") })}
              </p>
            )}
            <div className="flex justify-between gap-2">
              <Button variant="ghost" onClick={reset}>{t("Choose another file")}</Button>
              <Button onClick={apply} disabled={!outcome?.state || chosen.size === 0}>{t("Import")}</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
