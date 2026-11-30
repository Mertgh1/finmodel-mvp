"use client";

import { Plus } from "lucide-react";
import { useMemo } from "react";
import { KpiStrip } from "@/components/model/KpiStrip";
import { ImportButton } from "@/components/import/ImportButton";
import { PageShell, Surface } from "@/components/shell/PageShell";
import { AddButton, Field, ItemCard } from "@/components/studio/ItemCard";
import { COST_INPUT, COST_TYPE_LABELS } from "@/components/studio/labels";
import { RuleEditor } from "@/components/studio/rule/RuleEditor";
import { useCurrencySymbol } from "@/components/studio/useCurrencySymbol";
import { Segmented } from "@/components/ui/segmented";
import { total } from "@/engine/annualSummary";
import { buildUnitPnl } from "@/engine/unitPnl";
import { formatCurrencyCompact } from "@/lib/format";
import { defaultCostRule, newCostDriver } from "@/store/factories";
import { useModelStore } from "@/store/useModelStore";
import { CostDriverTypeSchema, type CostDriver } from "@/types/model";
import { CategorySelect, UnitSelect } from "./pickers";
import { useT } from "@/i18n/locale";

function CostCard({ cost }: { cost: CostDriver }) {
  const t = useT();
  const update = useModelStore((s) => s.updateItem);
  const remove = useModelStore((s) => s.removeItem);
  const duplicate = useModelStore((s) => s.duplicateItem);
  const updateRule = useModelStore((s) => s.updateRule);
  const symbol = useCurrencySymbol();
  const patch = (p: Partial<CostDriver>, label?: string) => update("costDrivers", cost.id, p, label);
  const input = COST_INPUT[cost.type];
  return (
    <ItemCard name={cost.name} enabled={cost.enabled} onToggle={(enabled) => patch({ enabled })} onRename={(name) => patch({ name })}
      onRemove={() => remove("costDrivers", cost.id)} onDuplicate={() => duplicate("costDrivers", cost.id)}>
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label={t("Cost center")}>
          <UnitSelect label={`${cost.name} cost center`} value={cost.unitId} onChange={(unitId) => patch({ unitId }, `Moved ${cost.name} to another cost center`)} />
        </Field>
        <Field label={t("Shown under")}>
          <CategorySelect label={`${cost.name} category`} value={cost.category} onChange={(category) => patch({ category })} />
        </Field>
        <Field label={t("Behaves as")}>
          <Segmented label={`${cost.name} behaviour`} size="xs" value={cost.type}
            onChange={(type) => patch({ type, rule: defaultCostRule(type) }, `Changed ${cost.name} to ${COST_TYPE_LABELS[type]}`)}
            options={CostDriverTypeSchema.options.map((x) => ({ value: x, label: t(COST_TYPE_LABELS[x]) }))} />
        </Field>
      </div>
      {cost.type === "percent_of_revenue" && (
        <Field label={t("Percentage of")}>
          <Segmented label={`${cost.name} revenue base`} size="xs" value={cost.revenueScope}
            onChange={(revenueScope) => patch({ revenueScope })}
            options={[{ value: "unit", label: t("This unit's revenue") }, { value: "company", label: t("Company revenue") }]} />
        </Field>
      )}
      <RuleEditor label={t(input.label)} unit={input.unit} hint={input.hint && t(input.hint)} symbol={symbol} rule={cost.rule}
        onChange={(rule) => updateRule({ kind: "cost", id: cost.id }, rule)} />
    </ItemCard>
  );
}

/** General costs grouped by cost center (business unit), each with its running total. */
export function CostsPage() {
  const t = useT();
  const state = useModelStore((s) => s.state);
  const calc = useModelStore((s) => s.calculated);
  const addItem = useModelStore((s) => s.addItem);
  const totals = useMemo(() => new Map(buildUnitPnl(calc).map((u) => [u.id, total(u.generalCosts)])), [calc]);
  return (
    <PageShell actions={<ImportButton focus="costs" />} intro={t("Overheads by cost center: rent, utilities, marketing, software… Each is fixed per month (with yearly raises if you like) or a percentage of its unit's or the company's revenue. Shared costs live in the central unit and can be allocated to units on the Financing & settings page.")}>
      <KpiStrip />
      {state.businessUnits.map((u) => {
        const costs = state.costDrivers.filter((c) => c.unitId === u.id);
        return (
          <Surface key={u.id} title={`${u.name}${u.central ? ` · ${t("central costs")}` : ""}`}
            sub={t("{n} costs · {v} over the plan", { n: costs.length, v: formatCurrencyCompact(totals.get(u.id) ?? 0, state.config.currency) })}>
            <div className="grid gap-3 lg:grid-cols-2">
              {costs.map((c) => <CostCard key={c.id} cost={c} />)}
            </div>
            <div className="mt-3">
              <AddButton onClick={() => addItem("costDrivers", newCostDriver(u.central ? "opex_ga" : "opex_sm", u.id))}>
                <Plus /> {t("Add a cost to {name}", { name: u.name })}
              </AddButton>
            </div>
          </Surface>
        );
      })}
    </PageShell>
  );
}
