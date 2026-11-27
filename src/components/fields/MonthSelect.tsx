"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { formatMonthLabel } from "@/lib/format";
import { useModelStore } from "@/store/useModelStore";

interface MonthSelectProps {
  value: number;
  /** YYYY-MM labels to choose from; defaults to the current model's months. */
  months?: string[];
  onChange: (month: number) => void;
  className?: string;
  "aria-label": string;
}

/** Picks a model month (0-based) labelled "M4 · Apr '27". */
export function MonthSelect({ value, onChange, className, months: given, ...aria }: MonthSelectProps) {
  const modelMonths = useModelStore((s) => s.calculated.months);
  const months = given ?? modelMonths;
  return (
    <NativeSelect
      className={className}
      aria-label={aria["aria-label"]}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      {months.map((ym, m) => (
        <option key={ym} value={m}>
          M{m + 1} · {formatMonthLabel(ym)}
        </option>
      ))}
    </NativeSelect>
  );
}
