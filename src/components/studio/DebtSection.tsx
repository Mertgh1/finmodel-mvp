"use client";

import { Plus } from "lucide-react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { useModelStore } from "@/store/useModelStore";
import { AddButton, Field, ItemCard } from "./ItemCard";
import { useCurrencySymbol } from "./useCurrencySymbol";

export function DebtSection() {
  const items = useModelStore((s) => s.state.debtItems);
  const add = useModelStore((s) => s.addDebtItem);
  const update = useModelStore((s) => s.updateDebtItem);
  const remove = useModelStore((s) => s.removeDebtItem);
  const symbol = useCurrencySymbol();
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Drawn in the start month; equal principal repayments over the term. Interest accrues on the
        beginning-of-month balance (no circularity).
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
          <div className="grid grid-cols-2 gap-2">
            <Field label="Principal">
              <NumericField aria-label="Principal" unit="currency" prefix={symbol} min={0} value={item.principal}
                onCommit={(principal) => update(item.id, { principal })} />
            </Field>
            <Field label="Annual interest rate">
              <NumericField aria-label="Annual interest rate" unit="percent" min={0} max={100} value={item.annualInterestRate}
                onCommit={(annualInterestRate) => update(item.id, { annualInterestRate })} />
            </Field>
            <Field label="Start month">
              <MonthSelect aria-label="Start month" value={item.startMonth}
                onChange={(startMonth) => update(item.id, { startMonth })} />
            </Field>
            <Field label="Term">
              <NumericField aria-label="Term (months)" unit="months" integer min={1} value={item.termMonths}
                onCommit={(termMonths) => update(item.id, { termMonths })} />
            </Field>
          </div>
        </ItemCard>
      ))}
      <AddButton onClick={add}><Plus /> Add Debt Facility</AddButton>
    </div>
  );
}
