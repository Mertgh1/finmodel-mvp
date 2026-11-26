"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { formatMonthLabel } from "@/lib/format";
import { useModelStore } from "@/store/useModelStore";

interface MonthSelectProps {
  value: number;
  onChange: (month: number) => void;
  className?: string;
  "aria-label": string;
}

/** Picks a model month (0-based) labelled "M4 · Apr '27". */
export function MonthSelect({ value, onChange, className, ...aria }: MonthSelectProps) {
  const months = useModelStore((s) => s.calculated.months);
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
