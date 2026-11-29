"use client";

import { Plus, Trash2 } from "lucide-react";
import { NumericField } from "@/components/fields/NumericField";
import { TextField } from "@/components/fields/TextField";
import { DIRECT_INPUT, DIRECT_KIND_LABELS } from "@/components/studio/labels";
import { RuleEditor } from "@/components/studio/rule/RuleEditor";
import { useCurrencySymbol } from "@/components/studio/useCurrencySymbol";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { newDirectCost } from "@/store/factories";
import { useModelStore } from "@/store/useModelStore";
import { DirectCostKindSchema, type RevenueDriver } from "@/types/model";
import { useT } from "@/i18n/locale";

/** Direct costs of one driver: product cost + handling, or staff time + device upkeep, commission… */
export function DirectCostEditor({ driver }: { driver: RevenueDriver }) {
  const t = useT();
  const add = useModelStore((s) => s.addDirectCost);
  const update = useModelStore((s) => s.updateDirectCost);
  const remove = useModelStore((s) => s.removeDirectCost);
  const updateRule = useModelStore((s) => s.updateRule);
  const symbol = useCurrencySymbol();
  const unitBased = driver.type !== "monthly_direct";
  const kinds = DirectCostKindSchema.options.filter((k) => unitBased || k === "percent_of_revenue" || k === "fixed_monthly");

  return (
    <div className="space-y-2 rounded-xl bg-muted/60 p-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold">{t("Direct costs")}</p>
        <p className="text-[11px] text-muted-foreground">
          {driver.offering === "service" ? t("Staff time, consumables, device maintenance, commission") : t("Product cost, handling, delivery, fees")}
        </p>
      </div>
      {driver.directCosts.length === 0 && <p className="text-xs text-muted-foreground">{t("No direct costs: this driver shows a 100% gross margin.")}</p>}
      {driver.directCosts.map((c) => {
        const spec = DIRECT_INPUT[c.kind];
        return (
          <div key={c.id} className="space-y-2 rounded-lg border bg-card p-2.5">
            <div className="flex items-center gap-2">
              <TextField value={c.name} aria-label="Direct cost name" onCommit={(name) => update(driver.id, c.id, { name })}
                className="h-7 flex-1 border-transparent font-medium shadow-none hover:border-input" />
              <NativeSelect aria-label={`${c.name} behaviour`} className="w-40" value={c.kind}
                onChange={(e) => {
                  const kind = DirectCostKindSchema.parse(e.target.value);
                  const fresh = newDirectCost(kind, driver.offering);
                  update(driver.id, c.id, { kind, rule: fresh.rule, minutesPerUnit: fresh.minutesPerUnit }, `Changed ${c.name} to ${DIRECT_KIND_LABELS[kind]}`);
                }}>
                {kinds.map((k) => <option key={k} value={k}>{t(DIRECT_KIND_LABELS[k])}</option>)}
              </NativeSelect>
              {c.kind === "labor" && (
                <NumericField aria-label={`${c.name} minutes per unit`} unit="count" min={0} className="w-28" value={c.minutesPerUnit}
                  onCommit={(minutesPerUnit) => update(driver.id, c.id, { minutesPerUnit }, `Set ${c.name} to ${minutesPerUnit} min per unit`)} />
              )}
              {c.kind === "labor" && <span className="text-[11px] text-muted-foreground">{t("min / unit")}</span>}
              <Button variant="ghost" size="icon-sm" aria-label={`Remove ${c.name}`} onClick={() => remove(driver.id, c.id)}>
                <Trash2 className="text-muted-foreground" />
              </Button>
            </div>
            <RuleEditor label={t(spec.label)} hint={t(spec.hint)} unit={spec.unit} symbol={symbol} rule={c.rule}
              onChange={(rule) => updateRule({ kind: "direct", id: driver.id, costId: c.id }, rule)} />
          </div>
        );
      })}
      <div className="flex flex-wrap gap-1.5">
        {kinds.map((k) => (
          <Button key={k} variant="outline" size="xs" className="rounded-full bg-card" onClick={() => add(driver.id, newDirectCost(k, driver.offering))}>
            <Plus /> {t(DIRECT_KIND_LABELS[k])}
          </Button>
        ))}
      </div>
    </div>
  );
}
