"use client";

import { NumericField } from "@/components/fields/NumericField";
import { Field } from "@/components/studio/ItemCard";
import { useCurrencySymbol } from "@/components/studio/useCurrencySymbol";
import { Segmented } from "@/components/ui/segmented";
import { RAMP_PRESETS } from "@/engine/ramp";
import { useT } from "@/i18n/locale";
import { cn } from "@/lib/utils";
import { RampShapeSchema, type Ramp, type RevenueDriver } from "@/types/model";

const SHAPE_LABELS = { fast_then_slow: "Fast, then slower", s_curve: "S-curve", linear: "Steady" } as const;

/** Mature level, opening level, months to mature, curve and growth once mature, with one-click presets. */
export function RampEditor({ driver, onChange }: { driver: RevenueDriver; onChange: (ramp: Ramp, label: string) => void }) {
  const t = useT();
  const symbol = useCurrencySymbol();
  const r = driver.ramp;
  const direct = driver.type === "monthly_direct";
  const what = direct ? t("Monthly revenue at maturity (per unit)")
    : driver.type === "recurring_mrr" ? t("Active customers at maturity (per unit)")
    : driver.offering === "service" ? t("Sessions per month at maturity (per unit)") : t("Units per month at maturity (per unit)");
  const set = (p: Partial<Ramp>, label: string) => onChange({ ...r, ...p }, `${driver.name}: ${label}`);
  const active = RAMP_PRESETS.find((p) => p.ramp.startPct === r.startPct && p.ramp.monthsToMature === r.monthsToMature
    && p.ramp.shape === r.shape && p.ramp.matureGrowthPct === r.matureGrowthPct)?.id;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("Ramp-up presets")}>
        {RAMP_PRESETS.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={active === p.id} title={t(p.hint)}
            onClick={() => set(p.ramp, `ramp-up preset ${p.label}`)}
            className={cn("rounded-full border px-3 py-1 text-xs transition-colors",
              active === p.id ? "border-primary bg-accent font-medium text-accent-foreground" : "bg-card hover:bg-muted")}>
            {t(p.label)}
          </button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={what} className="sm:col-span-2 lg:col-span-1">
          <NumericField aria-label={what} unit={direct ? "currency" : "count"} prefix={direct ? symbol : undefined} min={0} value={r.matureValue}
            onCommit={(matureValue) => set({ matureValue }, `mature level ${matureValue}`)} />
        </Field>
        <Field label={t("Opens at (% of mature)")}>
          <NumericField aria-label={t("Opens at (% of mature)")} unit="rate" min={0} max={100} value={r.startPct}
            onCommit={(startPct) => set({ startPct }, `opens at ${startPct}% of mature`)} />
        </Field>
        <Field label={t("Months to reach maturity")}>
          <NumericField aria-label={t("Months to reach maturity")} unit="months" integer min={0} max={60} value={r.monthsToMature}
            onCommit={(monthsToMature) => set({ monthsToMature }, `mature after ${monthsToMature} months`)} />
        </Field>
        <Field label={t("Growth once mature (per year)")}>
          <NumericField aria-label={t("Growth once mature (per year)")} unit="rate" min={-100} max={1000} value={r.matureGrowthPct}
            onCommit={(matureGrowthPct) => set({ matureGrowthPct }, `grows ${matureGrowthPct}%/yr once mature`)} />
        </Field>
      </div>
      <Field label={t("Ramp-up curve")}>
        <Segmented label={t("Ramp-up curve")} size="xs" value={r.shape} onChange={(shape) => set({ shape }, `${SHAPE_LABELS[shape]} ramp-up`)}
          options={RampShapeSchema.options.map((s) => ({ value: s, label: t(SHAPE_LABELS[s]) }))} />
      </Field>
    </div>
  );
}
