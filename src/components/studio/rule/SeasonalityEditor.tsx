"use client";

import { NumericField } from "@/components/fields/NumericField";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 12 calendar-month multipliers, edited as "% of a normal month" (100% = normal). */
export function SeasonalityEditor({ values, onChange }: { values: number[]; onChange: (values: number[]) => void }) {
  return (
    <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
      {MONTHS.map((label, i) => (
        <label key={label} className="block">
          <span className="block text-[10px] text-muted-foreground">{label}</span>
          <NumericField aria-label={`${label} seasonality`} unit="percent" min={0} value={values[i]}
            inputClassName="h-7 text-xs" onCommit={(v) => onChange(values.map((x, j) => (j === i ? v : x)))} />
        </label>
      ))}
    </div>
  );
}
