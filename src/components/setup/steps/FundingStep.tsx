"use client";

import { Plus, Trash2 } from "lucide-react";
import type * as React from "react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { currencySymbol } from "@/lib/format";
import { NativeSelect } from "@/components/ui/native-select";
import { METHOD_LABELS } from "@/components/studio/labels";
import { CENTRAL_UNIT } from "@/setup/answers";
import { newAssetAnswer, newLoanAnswer } from "@/setup/defaults";
import { DepreciationMethodSchema } from "@/types/model";
import { patchItem, useSetupStore } from "@/store/useSetupStore";
import { QuestionCard, useSetupMonths } from "../Question";
import { UnitPicker } from "../UnitPicker";
import { useT } from "@/i18n/locale";

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="space-y-1">
      <span className="block text-[11px] text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export function FundingStep() {
  const t = useT();
  const a = useSetupStore((s) => s.answers);
  const set = useSetupStore((s) => s.setAnswers);
  const months = useSetupMonths();
  const sym = currencySymbol(a.currency);

  return (
    <div className="space-y-4">
      <QuestionCard title={t("Which assets will you buy? (asset register)")}>
        <p className="text-xs text-muted-foreground">
          Equipment, fit-out, vehicles, devices: paid when bought, then depreciated from the next month over their life,
          straight-line or declining balance, down to any salvage value.
        </p>
        {a.assets.map((c) => {
          const p = (patch: Parameters<typeof patchItem<"assets">>[2]) => set(patchItem("assets", c.id, patch));
          return (
            <div key={c.id} className="space-y-2 rounded-xl border bg-background/60 p-3">
              <div className="grid items-end gap-2 sm:grid-cols-[1fr_9rem_9rem_9rem_auto]">
                <Cell label={t("Asset")}><Input value={c.name} onChange={(e) => p({ name: e.target.value })} /></Cell>
                <Cell label={t("Category")}><Input value={c.category} onChange={(e) => p({ category: e.target.value })} /></Cell>
                <Cell label={t("Business unit")}><UnitPicker label={`${c.name} unit`} value={c.unitId} onChange={(unitId) => p({ unitId })} /></Cell>
                <Cell label={t("Bought in")}><MonthSelect aria-label={`${c.name} month`} months={months} value={c.month} onChange={(month) => p({ month })} /></Cell>
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${c.name}`}
                  onClick={() => set((x) => ({ ...x, assets: x.assets.filter((i) => i.id !== c.id) }))}><Trash2 className="text-muted-foreground" /></Button>
              </div>
              <div className="grid items-end gap-2 sm:grid-cols-5">
                <Cell label={t("Cost")}><NumericField aria-label={`${c.name} cost`} unit="currency" prefix={sym} min={0} value={c.cost}
                  onCommit={(cost) => p({ cost })} /></Cell>
                <Cell label={t("Life (years)")}><NumericField aria-label={`${c.name} life`} unit="count" min={0.25} max={50} value={c.lifeYears}
                  onCommit={(lifeYears) => p({ lifeYears })} /></Cell>
                <Cell label={t("Depreciation")}>
                  <NativeSelect aria-label={`${c.name} method`} value={c.method}
                    onChange={(e) => p({ method: DepreciationMethodSchema.parse(e.target.value) })}>
                    {DepreciationMethodSchema.options.map((m) => <option key={m} value={m}>{t(METHOD_LABELS[m])}</option>)}
                  </NativeSelect>
                </Cell>
                <Cell label={t("Rate / year")}>
                  <NumericField aria-label={`${c.name} rate`} unit="rate" min={0} max={100} value={c.ratePct}
                    disabled={c.method === "straight_line"} onCommit={(ratePct) => p({ ratePct })} />
                </Cell>
                <Cell label={t("Salvage value")}><NumericField aria-label={`${c.name} salvage`} unit="currency" prefix={sym} min={0} value={c.salvage}
                  onCommit={(salvage) => p({ salvage })} /></Cell>
              </div>
            </div>
          );
        })}
        <Button variant="outline" size="sm"
          onClick={() => set((x) => ({ ...x, assets: [...x.assets, newAssetAnswer(x.units[0]?.id ?? CENTRAL_UNIT.id)] }))}>
          <Plus /> {t("Add an asset")}
        </Button>
      </QuestionCard>

      <QuestionCard title={t("Will you borrow money?")}>
        <p className="text-xs text-muted-foreground">{t("Loans are drawn in their start month and repaid in equal instalments over the term; interest is on the balance owed.")}</p>
        {a.loans.map((l) => (
          <div key={l.id} className="grid items-end gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_9rem_6rem_9rem_7rem_auto]">
            <Cell label={t("Loan")}><Input value={l.name} onChange={(e) => set(patchItem("loans", l.id, { name: e.target.value }))} /></Cell>
            <Cell label={t("Amount")}><NumericField aria-label={`${l.name} amount`} unit="currency" prefix={sym} min={0} value={l.amount}
              onCommit={(amount) => set(patchItem("loans", l.id, { amount }))} /></Cell>
            <Cell label={t("Rate / year")}><NumericField aria-label={`${l.name} rate`} unit="rate" min={0} max={100} value={l.ratePct}
              onCommit={(ratePct) => set(patchItem("loans", l.id, { ratePct }))} /></Cell>
            <Cell label={t("Drawn in")}><MonthSelect aria-label={`${l.name} month`} months={months} value={l.month}
              onChange={(month) => set(patchItem("loans", l.id, { month }))} /></Cell>
            <Cell label={t("Term (years)")}><NumericField aria-label={`${l.name} term`} unit="count" min={0.25} max={30} value={l.termYears}
              onCommit={(termYears) => set(patchItem("loans", l.id, { termYears }))} /></Cell>
            <Button variant="ghost" size="icon-sm" aria-label={`Remove ${l.name}`}
              onClick={() => set((x) => ({ ...x, loans: x.loans.filter((i) => i.id !== l.id) }))}><Trash2 className="text-muted-foreground" /></Button>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => set((x) => ({ ...x, loans: [...x.loans, newLoanAnswer()] }))}>
          <Plus /> {t("Add a loan")}
        </Button>
      </QuestionCard>
    </div>
  );
}
