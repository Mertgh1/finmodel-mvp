"use client";

import { useState } from "react";
import { parseNumberInput } from "@/lib/format";
import { formatGridValue, formatInputValue, fromDisplayUnit, type InputUnit } from "@/lib/units";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/locale";

interface SheetCellProps {
  value: number;
  unit: InputUnit;
  overridden: boolean;
  /** Commit a typed value; null = clear the manual value and return to the rule. */
  onCommit: (value: number | null) => void;
  label: string;
}

/** One editable month in the Model Sheet: click to type, Enter to save, empty to return to the rule. */
export function SheetCell({ value, unit, overridden, onCommit, label }: SheetCellProps) {
  const t = useT();
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const text = draft.trim();
    setDraft(null);
    if (text === "") return overridden ? onCommit(null) : undefined;
    const n = parseNumberInput(text);
    if (Number.isFinite(n)) onCommit(fromDisplayUnit(n, unit));
  };

  if (draft !== null) {
    return (
      <td className="border-b border-border/60 p-0">
        <input
          autoFocus
          // Spreadsheet behaviour: typing replaces the cell rather than appending to it.
          // (Started by typing a digit? keep it and put the caret after it.)
          onFocus={(e) => {
            const el = e.currentTarget;
            if (el.value === formatInputValue(value, unit)) el.select();
            else el.setSelectionRange(el.value.length, el.value.length);
          }}
          aria-label={label}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setDraft(null);
          }}
          className="h-7 w-full min-w-20 bg-amber-50 px-2 text-end text-xs tabular-nums outline-2 outline-ring dark:bg-amber-950/40"
        />
      </td>
    );
  }
  return (
    <td
      tabIndex={0}
      role="gridcell"
      aria-label={label}
      title={overridden ? t("Typed manually. Clear the cell to return to the rule.") : t("From the rule. Click to type a different value for this month.")}
      onClick={() => setDraft(formatInputValue(value, unit))}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === "F2") setDraft(formatInputValue(value, unit));
        else if (/^[0-9.\-]$/.test(e.key)) {
          e.preventDefault(); // the key seeds the editor; don't also type it into the new input
          setDraft(e.key);
        }
        else if (e.key === "Delete" || e.key === "Backspace") { if (overridden) onCommit(null); }
      }}
      className={cn(
        "cursor-text border-b border-border/60 px-2 py-1 text-end text-xs whitespace-nowrap tabular-nums text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/30",
        overridden && "bg-amber-50 font-semibold text-amber-800 dark:bg-amber-950/30 dark:text-amber-300",
      )}
    >
      {overridden && <span aria-hidden className="me-1 text-[8px] align-middle">●</span>}
      {formatGridValue(value, unit)}
    </td>
  );
}
