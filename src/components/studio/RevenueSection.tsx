"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useModelStore } from "@/store/useModelStore";
import { RevenueDriverTypeSchema, type RevenueDriver } from "@/types/model";
import { Field, ItemCard } from "./ItemCard";
import { REVENUE_FIELDS, REVENUE_TYPE_LABELS } from "./labels";
import { RuleEditor } from "./rule/RuleEditor";
import { useCurrencySymbol } from "./useCurrencySymbol";

function RevenueCard({ driver }: { driver: RevenueDriver }) {
  const update = useModelStore((s) => s.updateRevenueDriver);
  const remove = useModelStore((s) => s.removeRevenueDriver);
  const updateRule = useModelStore((s) => s.updateRule);
  const symbol = useCurrencySymbol();
  return (
    <ItemCard
      name={driver.name}
      enabled={driver.enabled}
      onToggle={(enabled) => update(driver.id, { enabled })}
      onRename={(name) => update(driver.id, { name })}
      onRemove={() => remove(driver.id)}
    >
      <Field label="Revenue model">
        <NativeSelect
          value={driver.type}
          onChange={(e) => {
            const type = RevenueDriverTypeSchema.parse(e.target.value);
            update(driver.id, { type }, `Changed ${driver.name} to ${REVENUE_TYPE_LABELS[type]}`);
          }}
        >
          {RevenueDriverTypeSchema.options.map((t) => (
            <option key={t} value={t}>{REVENUE_TYPE_LABELS[t]}</option>
          ))}
        </NativeSelect>
      </Field>
      {REVENUE_FIELDS[driver.type].map((spec) => (
        <RuleEditor
          key={spec.field}
          label={spec.label}
          unit={spec.unit}
          symbol={symbol}
          rule={driver[spec.field]}
          onChange={(rule) => updateRule({ kind: "revenue", id: driver.id, field: spec.field }, rule)}
        />
      ))}
    </ItemCard>
  );
}

export function RevenueSection() {
  const drivers = useModelStore((s) => s.state.revenueDrivers);
  const add = useModelStore((s) => s.addRevenueDriver);
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-3">
      {drivers.map((d) => <RevenueCard key={d.id} driver={d} />)}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="w-full border-dashed text-muted-foreground">
            <Plus /> Add Revenue Driver
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-56 p-1">
          {RevenueDriverTypeSchema.options.map((t) => (
            <Button key={t} variant="ghost" size="sm" className="w-full justify-start" onClick={() => { add(t); setOpen(false); }}>
              {REVENUE_TYPE_LABELS[t]}
            </Button>
          ))}
        </PopoverContent>
      </Popover>
    </div>
  );
}
