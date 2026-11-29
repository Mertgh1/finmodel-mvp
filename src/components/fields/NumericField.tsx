"use client";

import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { parseNumberInput } from "@/lib/format";
import { formatInputValue, fromDisplayUnit, type InputUnit, UNIT_SUFFIX } from "@/lib/units";
import { cn } from "@/lib/utils";

interface NumericFieldProps {
  value: number;
  onCommit: (value: number) => void;
  unit: InputUnit;
  /** Bounds in display units (e.g. 0–100 for a percent). */
  min?: number;
  max?: number;
  integer?: boolean;
  prefix?: string;
  className?: string;
  inputClassName?: string;
  disabled?: boolean;
  "aria-label": string;
}

/**
 * Number input that edits a local draft and commits on blur / Enter (Escape reverts),
 * so the model recalculates once per edit rather than on every keystroke.
 */
export function NumericField({
  value, onCommit, unit, min, max, integer, prefix, className, inputClassName, disabled, ...aria
}: NumericFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);
  const suffix = UNIT_SUFFIX[unit];

  const commit = () => {
    if (draft === null) return;
    let n = parseNumberInput(draft);
    if (!Number.isFinite(n)) return;
    if (integer) n = Math.round(n);
    if (min !== undefined) n = Math.max(min, n);
    if (max !== undefined) n = Math.min(max, n);
    const stored = fromDisplayUnit(n, unit);
    if (stored !== value) onCommit(stored);
  };

  return (
    <div className={cn("relative", className)}>
      {prefix && (
        <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-xs text-muted-foreground">
          {prefix}
        </span>
      )}
      <Input
        inputMode="decimal"
        disabled={disabled}
        aria-label={aria["aria-label"]}
        value={draft ?? formatInputValue(value, unit)}
        onFocus={(e) => {
          setDraft(formatInputValue(value, unit));
          e.currentTarget.select();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (!cancelled.current) commit();
          cancelled.current = false;
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            cancelled.current = true;
            e.currentTarget.blur();
          }
        }}
        className={cn("text-right tabular-nums", prefix && "pl-5", suffix && "pr-9", inputClassName)}
      />
      {suffix && (
        <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">
          {suffix}
        </span>
      )}
    </div>
  );
}
