"use client";

import { useState } from "react";
import { Field, ItemCard } from "@/components/studio/ItemCard";
import { OFFERING_LABELS, REVENUE_TYPE_LABELS, revenueFields } from "@/components/studio/labels";
import { RuleEditor } from "@/components/studio/rule/RuleEditor";
import { useCurrencySymbol } from "@/components/studio/useCurrencySymbol";
import { NativeSelect } from "@/components/ui/native-select";
import { Segmented } from "@/components/ui/segmented";
import type { DriverEconomics } from "@/engine/dashboard";
import { useT } from "@/i18n/locale";
import { formatCurrency, formatCurrencyCompact, formatPercent } from "@/lib/format";
import { newRevenueDriver } from "@/store/factories";
import { useModelStore } from "@/store/useModelStore";
import { OfferingSchema, RevenueDriverTypeSchema, type RevenueDriver } from "@/types/model";
import { DirectCostEditor } from "./DirectCostEditor";
import { DriverChart } from "./driver/DriverChart";
import { RampEditor } from "./driver/RampEditor";
import { SeasonPicker } from "./driver/SeasonPicker";
import { UnitsSoldEditor } from "./driver/UnitsSoldEditor";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-muted/60 px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="truncate text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h4 className="flex items-center gap-2 text-[13px] font-semibold">
        <span className="flex size-5 items-center justify-center rounded-full bg-accent text-[11px] text-accent-foreground">{n}</span>{title}
      </h4>
      {children}
    </section>
  );
}

/** One revenue driver: what it sells, where, how sales ramp up and grow, its season, price and direct costs. */
export function RevenueCard({ driver, economics }: { driver: RevenueDriver; economics?: DriverEconomics }) {
  const t = useT();
  const update = useModelStore((s) => s.updateItem);
  const remove = useModelStore((s) => s.removeItem);
  const duplicate = useModelStore((s) => s.duplicateItem);
  const updateRule = useModelStore((s) => s.updateRule);
  const currency = useModelStore((s) => s.state.config.currency);
  const symbol = useCurrencySymbol();
  const [show, setShow] = useState<"revenue" | "units">("revenue");
  const patch = (p: Partial<RevenueDriver>, label?: string) => update("revenueDrivers", driver.id, p, label);
  const fields = revenueFields(driver.type, driver.offering);
  const priceField = fields.find((f) => f.field === "price");
  const quantityField = fields.find((f) => f.field !== "price")!;

  const changeType = (type: RevenueDriver["type"]) => {
    const fresh = newRevenueDriver(driver.offering, type, driver.deployments[0].unitId);
    const needsRules = type === "monthly_direct" ? driver.amount.startValue === 0 : driver.price.startValue === 0;
    patch({ type, ...(needsRules ? { price: fresh.price, volume: fresh.volume, amount: fresh.amount } : {}), ramp: { ...driver.ramp, matureValue: fresh.ramp.matureValue } },
      `Changed ${driver.name} to ${REVENUE_TYPE_LABELS[type]}`);
  };

  return (
    <ItemCard name={driver.name} enabled={driver.enabled}
      onToggle={(enabled) => patch({ enabled })} onRename={(name) => patch({ name })}
      onRemove={() => remove("revenueDrivers", driver.id)} onDuplicate={() => duplicate("revenueDrivers", driver.id)}>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t("Sells a")}>
              <Segmented label={t("Offering")} value={driver.offering} onChange={(offering) => patch({ offering }, `Marked ${driver.name} as a ${offering}`)}
                options={OfferingSchema.options.map((o) => ({ value: o, label: t(OFFERING_LABELS[o]) }))} />
            </Field>
            <Field label={t("Revenue model")} className="min-w-52 flex-1">
              <NativeSelect value={driver.type} onChange={(e) => changeType(RevenueDriverTypeSchema.parse(e.target.value))}>
                {RevenueDriverTypeSchema.options.map((x) => <option key={x} value={x}>{t(REVENUE_TYPE_LABELS[x])}</option>)}
              </NativeSelect>
            </Field>
          </div>

          <Step n={1} title={t("Where it is sold")}>
            <UnitsSoldEditor driver={driver} onChange={(deployments, label) => patch({ deployments }, label)} />
          </Step>

          <Step n={2} title={t("How sales grow")}>
            <Segmented label={t("Growth style")} size="xs" value={driver.growthMode}
              onChange={(growthMode) => patch({ growthMode }, `${driver.name}: ${growthMode === "ramp" ? "ramp-up to maturity" : "custom rule"}`)}
              options={[{ value: "ramp", label: t("Ramp-up to maturity") }, { value: "rule", label: t("Custom rule") }]} />
            {driver.growthMode === "ramp"
              ? <RampEditor driver={driver} onChange={(ramp, label) => patch({ ramp }, label)} />
              : <RuleEditor label={t(quantityField.label)} unit={quantityField.unit} symbol={symbol} rule={driver[quantityField.field]}
                  onChange={(rule) => updateRule({ kind: "revenue", id: driver.id, field: quantityField.field }, rule)} />}
          </Step>

          {driver.growthMode === "ramp" && (
            <Step n={3} title={t("Seasonality")}>
              <SeasonPicker season={driver.season} onChange={(season) => patch({ season }, `${driver.name}: seasonality updated`)} />
            </Step>
          )}

          {priceField && (
            <Step n={driver.growthMode === "ramp" ? 4 : 3} title={t("Price")}>
              <RuleEditor label={t(priceField.label)} unit={priceField.unit} symbol={symbol} rule={driver.price}
                onChange={(rule) => updateRule({ kind: "revenue", id: driver.id, field: "price" }, rule)} />
            </Step>
          )}

          <DirectCostEditor driver={driver} />
        </div>

        <div className="space-y-3 xl:sticky xl:top-20 xl:self-start">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold">{t("Live preview by unit")}</p>
            {driver.type !== "monthly_direct" && (
              <Segmented label={t("Show")} size="xs" value={show} onChange={setShow}
                options={[{ value: "revenue", label: t("Revenue") }, { value: "units", label: t(quantityField.label) }]} />
            )}
          </div>
          <div className="rounded-xl border bg-background/50 p-2"><DriverChart driverId={driver.id} show={show} /></div>
          {economics && (
            <div className="grid grid-cols-2 gap-2">
              <Stat label={t("Revenue (all years)")} value={formatCurrencyCompact(economics.revenue, currency)} />
              <Stat label={t("Gross margin")} value={formatPercent(economics.grossMargin)} />
              <Stat label={t("Avg price / unit")} value={economics.pricePerUnit === null ? "—" : formatCurrency(economics.pricePerUnit, currency, 2)} />
              <Stat label={t("Gross profit / unit")} value={economics.profitPerUnit === null ? "—" : formatCurrency(economics.profitPerUnit, currency, 2)} />
            </div>
          )}
        </div>
      </div>
    </ItemCard>
  );
}
