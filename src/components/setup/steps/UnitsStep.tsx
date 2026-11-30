"use client";

import { Building2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { answerId } from "@/setup/defaults";
import { CENTRAL_UNIT } from "@/setup/answers";
import { patchItem, useSetupStore } from "@/store/useSetupStore";
import { QuestionCard } from "../Question";
import { useT } from "@/i18n/locale";

/** Business units / cost centers. Every model also has a central unit for shared costs. */
export function UnitsStep() {
  const t = useT();
  const units = useSetupStore((s) => s.answers.units);
  const set = useSetupStore((s) => s.setAnswers);
  const remove = (id: string) => set((a) => {
    const fallback = a.units.find((u) => u.id !== id)?.id ?? CENTRAL_UNIT.id;
    const move = <T extends { unitId: string }>(list: T[]) => list.map((x) => (x.unitId === id ? { ...x, unitId: fallback } : x));
    const streams = a.streams.map((st) => {
      const rest = st.openings.filter((o) => o.unitId !== id);
      return rest.length ? { ...st, openings: rest } : { ...st, openings: st.openings.map((o) => ({ ...o, unitId: fallback })) };
    });
    return { ...a, units: a.units.filter((u) => u.id !== id), streams, costs: move(a.costs), roles: move(a.roles), assets: move(a.assets) };
  });
  return (
    <QuestionCard title={t("Which business units or cost centers do you run?")}>
      <p className="text-xs text-muted-foreground">
        For example a clinic and a retail shop, or online and wholesale. Each revenue driver, cost, role and asset belongs
        to one unit, so you get a P&amp;L per unit. Shared costs go to <span className="font-medium">{CENTRAL_UNIT.name}</span> and can be
        spread over the units by their share of revenue.
      </p>
      <div className="space-y-2">
        {units.map((u) => (
          <div key={u.id} className="flex items-center gap-2 rounded-xl border bg-background/60 p-2">
            <Building2 className="ms-1 size-4 text-muted-foreground" />
            <Input aria-label="Unit name" value={u.name} placeholder={t("e.g. Clinic")}
              onChange={(e) => set(patchItem("units", u.id, { name: e.target.value }))} />
            <Button variant="ghost" size="icon-sm" aria-label={`Remove ${u.name}`} disabled={units.length === 1} onClick={() => remove(u.id)}>
              <Trash2 className="text-muted-foreground" />
            </Button>
          </div>
        ))}
        <div className="flex items-center gap-2 rounded-xl border border-dashed p-2 text-sm text-muted-foreground">
          <Building2 className="ms-1 size-4" /> {CENTRAL_UNIT.name} <span className="text-xs">{t("· always included for shared costs")}</span>
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={() => set((a) => ({ ...a, units: [...a.units, { id: answerId("bu"), name: "" }] }))}>
        <Plus /> {t("Add a business unit")}
      </Button>
    </QuestionCard>
  );
}
