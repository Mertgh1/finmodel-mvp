"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { parseNumberInput } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Number input that may be left empty (null); commits on blur / Enter, Escape reverts. */
export function OptionalNumberField({ value, onCommit, placeholder, className, prefix, ...aria }: {
  value: number | null; onCommit: (v: number | null) => void; placeholder?: string; className?: string; prefix?: string; "aria-label": string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = value === null ? "" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
  const commit = () => {
    if (draft === null) return;
    if (draft.trim() === "") return value === null ? undefined : onCommit(null);
    const n = parseNumberInput(draft);
    if (Number.isFinite(n) && n !== value) onCommit(n);
  };
  return (
    <div className={cn("relative", className)}>
      {prefix && <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-xs text-muted-foreground">{prefix}</span>}
      <Input aria-label={aria["aria-label"]} inputMode="decimal" placeholder={placeholder} value={draft ?? shown}
        onFocus={(e) => { setDraft(shown); e.currentTarget.select(); }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => { commit(); setDraft(null); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") { setDraft(null); e.currentTarget.blur(); }
        }}
        className={cn("text-right tabular-nums", prefix && "pl-5", value !== null && "border-primary/40 bg-accent/40")} />
    </div>
  );
}
