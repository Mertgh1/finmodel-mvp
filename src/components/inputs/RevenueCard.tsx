"use client";

import { Field, ItemCard } from "@/components/studio/ItemCard";
import { OFFERING_LABELS, REVENUE_TYPE_LABELS, revenueFields } from "@/components/studio/labels";
import { RuleEditor } from "@/components/studio/rule/RuleEditor";
import { useCurrencySymbol } from "@/components/studio/useCurrencySymbol";
import { NativeSelect } from "@/components/ui/native-select";
import { Segmented } from "@/components/ui/segmented";
import type { DriverEconomics } from "@/engine/dashboard";
import { formatCurrency, formatCurrencyCompact, formatPercent } from "@/lib/format";
import { newRevenueDriver } from "@/store/factories";
import { useModelStore } from "@/store/useModelStore";
import { OfferingSchema, RevenueDriverTypeSchema, type RevenueDriver } from "@/types/model";
import { DirectCostEditor } from "./DirectCostEditor";
import { UnitSelect } from "./pickers";
import { useT } from "@/i18n/locale";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="truncate text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}

/** One revenue driver: what it sells, how it is priced and grows, which unit earns it, and what each sale costs. */
export function RevenueCard({ driver, economics }: { driver: RevenueDriver; economics?: DriverEconomics }) {
  const t = useT();
  const update = useModelStore((s) => s.updateItem);
  const remove = useModelStore((s) => s.removeItem);
  const duplicate = useModelStore((s) => s.duplicateItem);
  const updateRule = useModelStore((s) => s.updateRule);
  const currency = useModelStore((s) => s.state.config.currency);
  const symbol = useCurrencySymbol();
  const patch = (p: Partial<RevenueDriver>, label?: string) => update("revenueDrivers", driver.id, p, label);

  const changeType = (type: RevenueDriver["type"]) => {
    const fresh = newRevenueDriver(driver.offering, type, driver.unitId);
    const needsRules = type === "monthly_direct" ? driver.amount.startValue === 0 : driver.price.startValue === 0;
    patch(needsRules ? { type, price: fresh.price, volume: fresh.volume, amount: fresh.amount } : { type },
      `Changed ${driver.name} to ${REVENUE_TYPE_LABELS[type]}`);
  };

  return (
    <ItemCard name={driver.name} enabled={driver.enabled}
      onToggle={(enabled) => patch({ enabled })} onRename={(name) => patch({ name })}
      onRemove={() => remove("revenueDrivers", driver.id)} onDuplicate={() => duplicate("revenueDrivers", driver.id)}>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t("Sells a")}>
          <Segmented label="Offering" value={driver.offering} onChange={(offering) => patch({ offering }, `Marked ${driver.name} as a ${offering}`)}
            options={OfferingSchema.options.map((o) => ({ value: o, label: t(OFFERING_LABELS[o]) }))} />
        </Field>
        <Field label={t("Business unit")} className="min-w-40 flex-1">
          <UnitSelect label={`${driver.name} business unit`} value={driver.unitId} onChange={(unitId) => patch({ unitId }, `Moved ${driver.name} to another unit`)} />
        </Field>
        <Field label={t("Revenue model")} className="min-w-44 flex-1">
          <NativeSelect value={driver.type} onChange={(e) => changeType(RevenueDriverTypeSchema.parse(e.target.value))}>
            {RevenueDriverTypeSchema.options.map((x) => <option key={x} value={x}>{t(REVENUE_TYPE_LABELS[x])}</option>)}
          </NativeSelect>
        </Field>
      </div>
      {revenueFields(driver.type, driver.offering).map((spec) => (
        <RuleEditor key={spec.field} label={t(spec.label)} unit={spec.unit} symbol={symbol} rule={driver[spec.field]}
          onChange={(rule) => updateRule({ kind: "revenue", id: driver.id, field: spec.field }, rule)} />
      ))}
      <DirectCostEditor driver={driver} />
      {economics && (
        <div className="grid grid-cols-2 gap-3 border-t pt-3 sm:grid-cols-4">
          <Stat label={t("Revenue (all years)")} value={formatCurrencyCompact(economics.revenue, currency)} />
          <Stat label={t("Gross margin")} value={formatPercent(economics.grossMargin)} />
          <Stat label={t("Avg price / unit")} value={economics.pricePerUnit === null ? "—" : formatCurrency(economics.pricePerUnit, currency, 2)} />
          <Stat label={t("Gross profit / unit")} value={economics.profitPerUnit === null ? "—" : formatCurrency(economics.profitPerUnit, currency, 2)} />
        </div>
      )}
    </ItemCard>
  );
}
