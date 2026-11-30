"use client";

import { Plus } from "lucide-react";
import { useMemo } from "react";
import { NumericField } from "@/components/fields/NumericField";
import { ImportButton } from "@/components/import/ImportButton";
import { PageShell, Surface } from "@/components/shell/PageShell";
import { AddButton, Field, ItemCard } from "@/components/studio/ItemCard";
import { RuleEditor } from "@/components/studio/rule/RuleEditor";
import { useCurrencySymbol } from "@/components/studio/useCurrencySymbol";
import { endOfYear, sumByYear } from "@/engine/annualSummary";
import { formatCurrency, formatNumber } from "@/lib/format";
import { defaultUnitId, newPayrollRole } from "@/store/factories";
import { useModelStore } from "@/store/useModelStore";
import type { PayrollRole } from "@/types/model";
import { CategorySelect, UnitSelect } from "./pickers";
import { useT } from "@/i18n/locale";

function RoleCard({ role, yearCost }: { role: PayrollRole; yearCost: number[] }) {
  const t = useT();
  const update = useModelStore((s) => s.updateItem);
  const remove = useModelStore((s) => s.removeItem);
  const duplicate = useModelStore((s) => s.duplicateItem);
  const updateRule = useModelStore((s) => s.updateRule);
  const currency = useModelStore((s) => s.state.config.currency);
  const symbol = useCurrencySymbol();
  const patch = (p: Partial<PayrollRole>, label?: string) => update("payroll", role.id, p, label);
  return (
    <ItemCard name={role.title} enabled={role.enabled} onToggle={(enabled) => patch({ enabled })} onRename={(title) => patch({ title })}
      onRemove={() => remove("payroll", role.id)} onDuplicate={() => duplicate("payroll", role.id)}>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label={t("Business unit")}><UnitSelect label={`${role.title} unit`} value={role.unitId} onChange={(unitId) => patch({ unitId })} /></Field>
        <Field label={t("Shown under")}><CategorySelect label={`${role.title} category`} value={role.category} onChange={(category) => patch({ category })} /></Field>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label={t("Salary per person / month")}>
          <NumericField aria-label={`${role.title} salary`} unit="currency" prefix={symbol} min={0} value={role.monthlySalary}
            onCommit={(monthlySalary) => patch({ monthlySalary }, `Set ${role.title} salary to ${formatCurrency(monthlySalary, currency)}`)} />
        </Field>
        <Field label={t("Raise each year")}>
          <NumericField aria-label={`${role.title} raise`} unit="rate" min={-100} value={role.annualRaisePct}
            onCommit={(annualRaisePct) => patch({ annualRaisePct }, `Set ${role.title} yearly raise to ${annualRaisePct}%`)} />
        </Field>
        <Field label={t("Employer costs on top")}>
          <NumericField aria-label={`${role.title} employer costs`} unit="rate" min={0} value={role.employerCostPct}
            onCommit={(employerCostPct) => patch({ employerCostPct })} />
        </Field>
      </div>
      <RuleEditor label={t("Headcount")} unit="count" symbol={symbol} rule={role.headcount}
        hint={t("Add a growth change with a new level to model hiring (e.g. 4 people, then 6 from Month 16).")}
        onChange={(rule) => updateRule({ kind: "headcount", id: role.id }, rule)} />
      <p className="text-xs text-muted-foreground">
        {t("Cost incl. employer costs:")} {yearCost.map((c, y) => `Y${y + 1} ${formatCurrency(c, currency)}`).join(" · ")}
      </p>
    </ItemCard>
  );
}

export function PayrollPage() {
  const t = useT();
  const state = useModelStore((s) => s.state);
  const calc = useModelStore((s) => s.calculated);
  const addItem = useModelStore((s) => s.addItem);
  const pay = calc.schedules.payroll;
  const byRole = useMemo(() => new Map(pay.byRole.map((r) => [r.id, sumByYear(r.cost)])), [pay]);
  const heads = endOfYear(pay.headcount);
  const costs = sumByYear(pay.total);
  const cur = state.config.currency;
  return (
    <PageShell intro={t("Your team, role by role: salary, yearly raises (applied on each plan anniversary), employer costs, and a headcount rule for hiring plans. Each role belongs to a business unit and shows up under the cost category you choose.")}
      actions={<><MonthSelectHint /><ImportButton focus="payroll" /></>}>
      <Surface title={t("Team at a glance")}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {heads.map((h, y) => (
            <div key={y} className="rounded-xl bg-muted/60 p-3">
              <p className="text-[11px] text-muted-foreground">{t("Year {n}", { n: y + 1 })}</p>
              <p className="text-lg font-semibold tabular-nums">{t("{n} people", { n: formatNumber(h, 1) })}</p>
              <p className="text-xs text-muted-foreground tabular-nums">{t("{v} payroll", { v: formatCurrency(costs[y], cur) })}</p>
            </div>
          ))}
        </div>
      </Surface>
      <div className="grid gap-4 xl:grid-cols-2">
        {state.payroll.map((r) => <RoleCard key={r.id} role={r} yearCost={byRole.get(r.id) ?? []} />)}
      </div>
      <AddButton onClick={() => addItem("payroll", newPayrollRole(defaultUnitId(state)))}><Plus /> {t("Add a role")}</AddButton>
    </PageShell>
  );
}

/** Placeholder keeps the header layout consistent with other input pages. */
function MonthSelectHint() {
  const t = useT();
  return <span className="hidden text-xs text-muted-foreground lg:inline">{t("Year-end headcount and payroll update live")}</span>;
}

