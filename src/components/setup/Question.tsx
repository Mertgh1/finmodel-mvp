"use client";

import type * as React from "react";
import { monthLabels } from "@/engine/calculateModel";
import { cn } from "@/lib/utils";
import { useSetupStore } from "@/store/useSetupStore";

/** One question of the guided setup: the question, an optional "why it matters" hint, and its answer control. */
export function Question({ q, hint, children, className }: { q: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <p className="text-sm font-medium">{q}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {children}
    </div>
  );
}

/** A group of related questions with a heading. */
export function QuestionCard({ title, children, actions }: { title: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-sm font-semibold">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** Choice chips for short multiple-choice questions. */
export function Choice<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cn("rounded-lg border px-3 py-1.5 text-left text-sm transition-colors",
            value === o.value ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100" : "bg-card hover:bg-muted")}>
          <span className="block font-medium">{o.label}</span>
          {o.hint && <span className="block text-[11px] text-muted-foreground">{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}

/** Month labels for the horizon being set up (not the current model's). */
export function useSetupMonths(): string[] {
  const { startDate, horizonYears } = useSetupStore((s) => s.answers);
  return monthLabels(startDate, horizonYears * 12);
}
