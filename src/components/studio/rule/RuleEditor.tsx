"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { Button } from "@/components/ui/button";
import { describeRule } from "@/lib/ruleText";
import { formatUnitValue, type InputUnit } from "@/lib/units";
import { cn } from "@/lib/utils";
import { useModelStore } from "@/store/useModelStore";
import type { Rule, RulePhase } from "@/types/model";
import { PhaseRow } from "./PhaseRow";
import { SeasonalityEditor } from "./SeasonalityEditor";
import { useT } from "@/i18n/locale";

interface RuleEditorProps {
  label: string;
  rule: Rule;
  unit: InputUnit;
  symbol: string;
  onChange: (rule: Rule) => void;
  hint?: string;
}

const isInitial = (p: RulePhase, rule: Rule) => p.fromMonth <= rule.startMonth;

/**
 * Edits one input rule: where it starts, how it grows (one or more phases), when it ends,
 * seasonality, and manual cell edits. The one-line summary shows the rule in plain English.
 */
export function RuleEditor({ label, rule, unit, symbol, onChange, hint }: RuleEditorProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const months = useModelStore((s) => s.calculated.months.length);
  const prefix = unit === "currency" ? symbol : undefined;
  const fmt = (v: number) => formatUnitValue(v, unit, symbol);
  const phases = [...rule.phases].sort((a, b) => a.fromMonth - b.fromMonth);

  const setPhases = (next: RulePhase[]) => onChange({ ...rule, phases: next });
  const addPhase = () => {
    const last = phases.at(-1);
    const fromMonth = phases.length === 0 ? rule.startMonth : Math.min((last?.fromMonth ?? rule.startMonth) + 12, months - 1);
    setPhases([...phases, { fromMonth, growthPct: 0, basis: last?.basis ?? "monthly", resetValue: null }]);
  };

  return (
    <div className="rounded-md border border-dashed">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full items-center gap-2 px-2 py-1.5 text-start hover:bg-muted/40">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium">{label}</p>
          <p className="truncate text-xs text-muted-foreground">{describeRule(rule, fmt, t)}</p>
        </div>
        <span className="text-[11px] text-muted-foreground">{open ? t("Done") : t("Edit rule")}</span>
        <ChevronDown className={cn("size-3.5 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="space-y-2 border-t p-2">
          {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
          <div className="flex flex-wrap items-end gap-2">
            <label className="w-36 space-y-1">
              <span className="block text-[11px] text-muted-foreground">{t("Starts in")}</span>
              <MonthSelect aria-label={`${label} start month`} value={rule.startMonth}
                onChange={(startMonth) => onChange({
                  ...rule,
                  startMonth,
                  // the initial growth phase moves with the start
                  phases: rule.phases.map((p) => (isInitial(p, rule) ? { ...p, fromMonth: startMonth } : p)),
                })} />
            </label>
            <label className="w-32 space-y-1">
              <span className="block text-[11px] text-muted-foreground">{t("Starting value")}</span>
              <NumericField aria-label={`${label} starting value`} unit={unit} prefix={prefix} value={rule.startValue}
                onCommit={(startValue) => onChange({ ...rule, startValue })} />
            </label>
            <label className="w-40 space-y-1">
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <input type="checkbox" checked={rule.endMonth !== null}
                  onChange={(e) => onChange({ ...rule, endMonth: e.target.checked ? months - 1 : null })} />
                {t("Ends in")}
              </span>
              {rule.endMonth !== null
                ? <MonthSelect aria-label={`${label} end month`} value={rule.endMonth} onChange={(endMonth) => onChange({ ...rule, endMonth })} />
                : <p className="h-8 text-xs leading-8 text-muted-foreground">{t("runs to the end")}</p>}
            </label>
          </div>

          {phases.map((p, i) => (
            <PhaseRow key={i} phase={p} isInitial={isInitial(p, rule)} unit={unit} prefix={prefix} fallbackLevel={rule.startValue}
              onChange={(next) => setPhases(phases.map((x, j) => (j === i ? next : x)))}
              onRemove={() => setPhases(phases.filter((_, j) => j !== i))} />
          ))}
          <Button variant="ghost" size="xs" onClick={addPhase}>
            <Plus /> {phases.length === 0 ? t("Add growth") : t("Add a growth change")}
          </Button>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs">
              <input type="checkbox" checked={rule.seasonality !== null}
                onChange={(e) => onChange({ ...rule, seasonality: e.target.checked ? Array(12).fill(1) : null })} />
              {t("Seasonality (% of a normal month, by calendar month)")}
            </label>
            {rule.seasonality && (
              <SeasonalityEditor values={rule.seasonality} onChange={(seasonality) => onChange({ ...rule, seasonality })} />
            )}
          </div>

          {rule.overrides.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {rule.overrides.length} month{rule.overrides.length === 1 ? "" : "s"} typed in manually on the Model Sheet.{" "}
              <button type="button" className="underline hover:text-foreground" onClick={() => onChange({ ...rule, overrides: [] })}>
                {t("Return all to the rule")}
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
