"use client";

import { Plus } from "lucide-react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { useModelStore } from "@/store/useModelStore";
import { AddButton, Field, ItemCard } from "./ItemCard";
import { useCurrencySymbol } from "./useCurrencySymbol";

export function CapexSection() {
  const items = useModelStore((s) => s.state.capexItems);
  const add = useModelStore((s) => s.addCapexItem);
  const update = useModelStore((s) => s.updateCapexItem);
  const remove = useModelStore((s) => s.removeCapexItem);
  const symbol = useCurrencySymbol();
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Straight-line depreciation begins the month after purchase.
      </p>
      {items.map((item) => (
        <ItemCard
          key={item.id}
          name={item.name}
          enabled={item.enabled}
          onToggle={(enabled) => update(item.id, { enabled })}
          onRename={(name) => update(item.id, { name })}
          onRemove={() => remove(item.id)}
        >
          <div className="grid grid-cols-3 gap-2">
            <Field label="Amount">
              <NumericField aria-label="Amount" unit="currency" prefix={symbol} min={0} value={item.amount}
                onCommit={(amount) => update(item.id, { amount })} />
            </Field>
            <Field label="Purchase month">
              <MonthSelect aria-label="Purchase month" value={item.purchaseMonth}
                onChange={(purchaseMonth) => update(item.id, { purchaseMonth })} />
            </Field>
            <Field label="Useful life">
              <NumericField aria-label="Useful life (months)" unit="months" integer min={1} value={item.usefulLifeMonths}
                onCommit={(usefulLifeMonths) => update(item.id, { usefulLifeMonths })} />
            </Field>
          </div>
        </ItemCard>
      ))}
      <AddButton onClick={add}><Plus /> Add CapEx Item</AddButton>
    </div>
  );
}
