"use client";

import { Plus } from "lucide-react";
import { NativeSelect } from "@/components/ui/native-select";
import { defaultCostRule } from "@/store/factories";
import { useModelStore } from "@/store/useModelStore";
import { CostCategorySchema, CostDriverTypeSchema, type CostDriver } from "@/types/model";
import { AddButton, Field, ItemCard } from "./ItemCard";
import { COST_CATEGORY_LABELS, COST_INPUT, COST_TYPE_LABELS } from "./labels";
import { LinkedStreamsPicker } from "./LinkedStreamsPicker";
import { RuleEditor } from "./rule/RuleEditor";
import { useCurrencySymbol } from "./useCurrencySymbol";

function CostCard({ driver }: { driver: CostDriver }) {
  const update = useModelStore((s) => s.updateCostDriver);
  const remove = useModelStore((s) => s.removeCostDriver);
  const updateRule = useModelStore((s) => s.updateRule);
  const symbol = useCurrencySymbol();
  const input = COST_INPUT[driver.type];
  return (
    <ItemCard
      name={driver.name}
      enabled={driver.enabled}
      onToggle={(enabled) => update(driver.id, { enabled })}
      onRename={(name) => update(driver.id, { name })}
      onRemove={() => remove(driver.id)}
    >
      <div className="grid grid-cols-2 gap-2">
        <Field label="Category">
          <NativeSelect
            value={driver.category}
            onChange={(e) => {
              const category = CostCategorySchema.parse(e.target.value);
              update(driver.id, { category }, `Moved ${driver.name} to ${COST_CATEGORY_LABELS[category]}`);
            }}
          >
            {CostCategorySchema.options.map((c) => <option key={c} value={c}>{COST_CATEGORY_LABELS[c]}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Cost behaviour">
          <NativeSelect
            value={driver.type}
            onChange={(e) => {
              const type = CostDriverTypeSchema.parse(e.target.value);
              // Inputs mean different things per type ($ vs % vs $/unit), so start fresh.
              update(
                driver.id,
                { type, rule: defaultCostRule(type) },
                `Changed ${driver.name} to ${COST_TYPE_LABELS[type]}`,
              );
            }}
          >
            {CostDriverTypeSchema.options.map((t) => <option key={t} value={t}>{COST_TYPE_LABELS[t]}</option>)}
          </NativeSelect>
        </Field>
      </div>
      {driver.type !== "fixed_monthly" && (
        <LinkedStreamsPicker
          selected={driver.linkedStreamIds}
          unitStreamsOnly={driver.type === "per_unit_sold"}
          onChange={(linkedStreamIds) => update(driver.id, { linkedStreamIds })}
        />
      )}
      <RuleEditor
        label={input.label}
        unit={input.unit}
        hint={input.hint}
        symbol={symbol}
        rule={driver.rule}
        onChange={(rule) => updateRule({ kind: "cost", id: driver.id }, rule)}
      />
    </ItemCard>
  );
}

export function CostSection() {
  const drivers = useModelStore((s) => s.state.costDrivers);
  const add = useModelStore((s) => s.addCostDriver);
  return (
    <div className="space-y-5">
      {CostCategorySchema.options.map((category) => (
        <section key={category} className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {COST_CATEGORY_LABELS[category]}
          </h3>
          {drivers.filter((d) => d.category === category).map((d) => <CostCard key={d.id} driver={d} />)}
          <AddButton onClick={() => add(category)}>
            <Plus /> Add {COST_CATEGORY_LABELS[category]} Driver
          </AddButton>
        </section>
      ))}
    </div>
  );
}
