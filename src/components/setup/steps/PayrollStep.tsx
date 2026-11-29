"use client";

import { Plus, Trash2 } from "lucide-react";
import type * as React from "react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { COST_CATEGORY_LABELS } from "@/components/studio/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { currencySymbol } from "@/lib/format";
import { CENTRAL_UNIT, type RoleAnswer } from "@/setup/answers";
import { newRoleAnswer } from "@/setup/defaults";
import { patchItem, useSetupStore } from "@/store/useSetupStore";
import { CostCategorySchema } from "@/types/model";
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

function RoleRow({ role }: { role: RoleAnswer }) {
  const t = useT();
  const currency = useSetupStore((s) => s.answers.currency);
  const set = useSetupStore((s) => s.setAnswers);
  const months = useSetupMonths();
  const patch = (p: Partial<RoleAnswer>) => set(patchItem("roles", role.id, p));
  const hiring = role.laterHeadcount !== null;
  return (
    <div className="space-y-2 rounded-xl border bg-background/60 p-3">
      <div className="grid items-end gap-2 sm:grid-cols-[1fr_9rem_9rem_auto]">
        <Cell label={t("Role")}><Input value={role.title} onChange={(e) => patch({ title: e.target.value })} /></Cell>
        <Cell label={t("Business unit")}><UnitPicker label={`${role.title} unit`} value={role.unitId} onChange={(unitId) => patch({ unitId })} /></Cell>
        <Cell label={t("Shown under")}>
          <NativeSelect aria-label={`${role.title} category`} value={role.category}
            onChange={(e) => patch({ category: CostCategorySchema.parse(e.target.value) })}>
            {CostCategorySchema.options.map((c) => <option key={c} value={c}>{t(COST_CATEGORY_LABELS[c])}</option>)}
          </NativeSelect>
        </Cell>
        <Button variant="ghost" size="icon-sm" aria-label={`Remove ${role.title}`}
          onClick={() => set((a) => ({ ...a, roles: a.roles.filter((r) => r.id !== role.id) }))}>
          <Trash2 className="text-muted-foreground" />
        </Button>
      </div>
      <div className="grid items-end gap-2 sm:grid-cols-6">
        <Cell label={t("People")}><NumericField aria-label={`${role.title} headcount`} unit="count" min={0} value={role.headcount}
          onCommit={(headcount) => patch({ headcount: Math.round(headcount) })} /></Cell>
        <Cell label={t("From")}><MonthSelect aria-label={`${role.title} start`} months={months} value={role.startMonth}
          onChange={(startMonth) => patch({ startMonth })} /></Cell>
        <Cell label={t("Salary / month")}><NumericField aria-label={`${role.title} salary`} unit="currency" prefix={currencySymbol(currency)} min={0}
          value={role.monthlySalary} onCommit={(monthlySalary) => patch({ monthlySalary })} /></Cell>
        <Cell label={t("Raise / year")}><NumericField aria-label={`${role.title} raise`} unit="rate" min={-100} value={role.raisePct}
          onCommit={(raisePct) => patch({ raisePct })} /></Cell>
        <Cell label={t("Employer costs")}><NumericField aria-label={`${role.title} employer costs`} unit="rate" min={0} value={role.employerPct}
          onCommit={(employerPct) => patch({ employerPct })} /></Cell>
        <Cell label={t("Hire more later?")}>
          <label className="flex h-8 items-center gap-1.5 text-xs">
            <input type="checkbox" checked={hiring} onChange={(e) => patch({ laterHeadcount: e.target.checked ? role.headcount + 1 : null })} />
            {hiring ? "Yes" : "No"}
          </label>
        </Cell>
      </div>
      {hiring && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {t("Grow to")}
          <NumericField aria-label={`${role.title} later headcount`} className="w-20" unit="count" min={0} value={role.laterHeadcount ?? 0}
            onCommit={(n) => patch({ laterHeadcount: Math.round(n) })} />
          {t("people from")}
          <MonthSelect aria-label={`${role.title} hiring month`} className="w-40" months={months} value={role.laterMonth}
            onChange={(laterMonth) => patch({ laterMonth })} />
        </div>
      )}
    </div>
  );
}

export function PayrollStep() {
  const t = useT();
  const roles = useSetupStore((s) => s.answers.roles);
  const set = useSetupStore((s) => s.setAnswers);
  const firstUnit = useSetupStore((s) => s.answers.units[0]?.id ?? CENTRAL_UNIT.id);
  return (
    <QuestionCard title={t("Who works in the business?")}>
      <p className="text-xs text-muted-foreground">
        One line per role. Raises apply once a year; employer costs cover payroll taxes, pension and benefits on top of salary.
        Put technicians whose time you already counted as a direct cost of a service here only if they are also salaried.
      </p>
      <div className="space-y-2">{roles.map((r) => <RoleRow key={r.id} role={r} />)}</div>
      <Button variant="outline" size="sm" onClick={() => set((a) => ({ ...a, roles: [...a.roles, newRoleAnswer(firstUnit)] }))}>
        <Plus /> {t("Add a role")}
      </Button>
    </QuestionCard>
  );
}
