"use client";

import { X } from "lucide-react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import type { InputUnit } from "@/lib/units";
import { GrowthBasisSchema, type GrowthBasis, type RulePhase } from "@/types/model";
import { useT } from "@/i18n/locale";

const BASIS_OPTIONS: Record<GrowthBasis, string> = {
  monthly: "% per month",
  annual_smooth: "% per year (smooth)",
  annual_step: "% raise each year",
};

interface PhaseRowProps {
  phase: RulePhase;
  /** True for the phase that starts with the rule (its month is fixed to the start). */
  isInitial: boolean;
  unit: InputUnit;
  prefix?: string;
  fallbackLevel: number;
  onChange: (phase: RulePhase) => void;
  onRemove: () => void;
}

/** One growth phase: "From M13 · +2 % per month · (optional) jump to new level". */
export function PhaseRow({ phase, isInitial, unit, prefix, fallbackLevel, onChange, onRemove }: PhaseRowProps) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-md bg-muted/40 p-2">
      <label className="w-36 space-y-1">
        <span className="block text-[11px] text-muted-foreground">{isInitial ? t("Growth from start") : t("From")}</span>
        {isInitial ? (
          <p className="h-8 text-xs leading-8 text-muted-foreground">{t("same month as start")}</p>
        ) : (
          <MonthSelect aria-label={t("Growth change month")} value={phase.fromMonth} onChange={(fromMonth) => onChange({ ...phase, fromMonth })} />
        )}
      </label>
      <label className="w-24 space-y-1">
        <span className="block text-[11px] text-muted-foreground">{t("Growth")}</span>
        <NumericField aria-label={t("Growth rate")} unit="rate" min={-100} value={phase.growthPct}
          onCommit={(growthPct) => onChange({ ...phase, growthPct })} />
      </label>
      <label className="w-40 space-y-1">
        <span className="block text-[11px] text-muted-foreground">{t("Applied")}</span>
        <NativeSelect aria-label={t("Growth basis")} value={phase.basis}
          onChange={(e) => onChange({ ...phase, basis: GrowthBasisSchema.parse(e.target.value) })}>
          {GrowthBasisSchema.options.map((b) => <option key={b} value={b}>{t(BASIS_OPTIONS[b])}</option>)}
        </NativeSelect>
      </label>
      {!isInitial && (
        <div className="w-32 space-y-1">
          <span className="block text-[11px] text-muted-foreground">{t("New level")}</span>
          {phase.resetValue === null ? (
            <Button variant="ghost" size="xs" className="h-8" onClick={() => onChange({ ...phase, resetValue: fallbackLevel })}>
              {t("+ set new level")}
            </Button>
          ) : (
            <div className="flex items-center gap-1">
              <NumericField aria-label={t("New level")} unit={unit} prefix={prefix} value={phase.resetValue}
                onCommit={(resetValue) => onChange({ ...phase, resetValue })} />
              <Button variant="ghost" size="icon-sm" aria-label={t("Remove new level")} onClick={() => onChange({ ...phase, resetValue: null })}>
                <X />
              </Button>
            </div>
          )}
        </div>
      )}
      <Button variant="ghost" size="icon-sm" className="ms-auto" aria-label={t("Remove growth change")} onClick={onRemove}>
        <X className="text-muted-foreground" />
      </Button>
    </div>
  );
}
