"use client";

import { cn } from "@/lib/utils";

/** iOS-style segmented control. */
export function Segmented<T extends string>({ value, options, onChange, label, size = "sm" }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string; size?: "sm" | "xs";
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-[9px] bg-secondary p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cn("rounded-[7px] font-medium whitespace-nowrap transition-all",
            size === "sm" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[11px]",
            value === o.value ? "bg-card text-foreground shadow-[0_1px_3px_rgba(0,0,0,0.12)]" : "text-muted-foreground hover:text-foreground")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
