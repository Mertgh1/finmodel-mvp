"use client";

import { useState } from "react";
import { NumericField } from "@/components/fields/NumericField";
import { Button } from "@/components/ui/button";
import { fillYear, MODEL_YEARS, MONTHS_PER_YEAR, seriesEndpoints, setMonth, yearValues } from "@/engine/inputHelpers";
import { formatMonthLabel } from "@/lib/format";
import { formatUnitValue, type InputUnit } from "@/lib/units";
import { cn } from "@/lib/utils";
import { type SeriesTarget, useModelStore } from "@/store/useModelStore";
import { GrowthRampPopover } from "./GrowthRampPopover";

type Mode = "summary" | "yearly" | "monthly";

interface SeriesEditorProps {
  label: string;
  series: number[];
  unit: InputUnit;
  symbol: string;
  target: SeriesTarget;
  onChange: (series: number[]) => void;
  hint?: string;
}

/** Edit a 36-month input series: summary, per-year flat values, or every month. */
export function SeriesEditor({ label, series, unit, symbol, target, onChange, hint }: SeriesEditorProps) {
  const [mode, setMode] = useState<Mode>("summary");
  const months = useModelStore((s) => s.calculated.months);
  const { first, last } = seriesEndpoints(series);
  const prefix = unit === "currency" ? symbol : undefined;
  const min = unit === "percent" ? undefined : 0;

  return (
    <div className="rounded-md border border-dashed p-2">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium">{label}</p>
          <p className="truncate text-xs text-muted-foreground tabular-nums">
            M1 {formatUnitValue(first, unit, symbol)} → M36 {formatUnitValue(last, unit, symbol)}
          </p>
        </div>
        <GrowthRampPopover target={target} series={series} unit={unit} symbol={symbol} />
        {(["yearly", "monthly"] as const).map((m) => (
          <Button
            key={m}
            variant={mode === m ? "secondary" : "ghost"}
            size="xs"
            onClick={() => setMode(mode === m ? "summary" : m)}
            aria-pressed={mode === m}
          >
            {m === "yearly" ? "By year" : "Monthly"}
          </Button>
        ))}
      </div>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}

      {mode === "yearly" && (
        <div className="mt-2 grid grid-cols-3 gap-2">
          {yearValues(series).map((v, y) => (
            <div key={y} className="space-y-1">
              <p className="text-[11px] text-muted-foreground">Year {y + 1} (each month)</p>
              <NumericField
                aria-label={`${label} year ${y + 1}`}
                value={v ?? series[y * MONTHS_PER_YEAR]}
                unit={unit}
                prefix={prefix}
                min={min}
                inputClassName={cn(v === null && "text-muted-foreground italic")}
                onCommit={(val) => onChange(fillYear(series, y, val))}
              />
              {v === null && <p className="text-[10px] text-muted-foreground">varies – editing sets all 12</p>}
            </div>
          ))}
        </div>
      )}

      {mode === "monthly" && (
        <div className="mt-2 space-y-2">
          {Array.from({ length: MODEL_YEARS }, (_, y) => (
            <div key={y}>
              <p className="mb-1 text-[11px] font-medium text-muted-foreground">Year {y + 1}</p>
              <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
                {series.slice(y * MONTHS_PER_YEAR, (y + 1) * MONTHS_PER_YEAR).map((v, i) => {
                  const m = y * MONTHS_PER_YEAR + i;
                  return (
                    <label key={m} className="block">
                      <span className="block text-[10px] text-muted-foreground">
                        M{m + 1} · {formatMonthLabel(months[m])}
                      </span>
                      <NumericField
                        aria-label={`${label} month ${m + 1}`}
                        value={v}
                        unit={unit}
                        min={min}
                        inputClassName="h-7 px-1.5 pr-1.5 text-xs"
                        onCommit={(val) => onChange(setMonth(series, m, val))}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
