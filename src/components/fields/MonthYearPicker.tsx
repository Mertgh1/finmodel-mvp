"use client";

import { useLocaleStore } from "@/i18n/locale";
import { cn } from "@/lib/utils";

/**
 * Month + year dropdowns for a YYYY-MM value. Works in every browser (Safari and Firefox
 * have no native month picker). Month names follow the app language.
 */
export function MonthYearPicker({ value, onChange, className, compact, ...aria }: {
  value: string; onChange: (yyyyMm: string) => void; className?: string; compact?: boolean; "aria-label": string;
}) {
  const locale = useLocaleStore((s) => s.locale);
  const [y, m] = value.split("-").map(Number);
  // A window around the chosen year (render stays deterministic: no clock reads).
  const years = Array.from({ length: 14 }, (_, i) => y - 5 + i);
  const fmt = new Intl.DateTimeFormat(locale === "ar" ? "ar" : "en-US", { month: compact ? "short" : "long", timeZone: "UTC" });
  const months = Array.from({ length: 12 }, (_, i) => fmt.format(new Date(Date.UTC(2000, i, 1))));
  const set = (yy: number, mm: number) => onChange(`${yy}-${String(mm).padStart(2, "0")}`);
  const select = cn(
    "h-9 rounded-lg border border-input bg-card px-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
    compact && "h-6 rounded-full border-transparent bg-muted/60 px-2 text-xs font-medium",
  );
  return (
    <div role="group" aria-label={aria["aria-label"]} className={cn("flex gap-1.5", className)}>
      <select aria-label={`${aria["aria-label"]} (month)`} className={cn(select, "flex-1")} value={m} onChange={(e) => set(y, Number(e.target.value))}>
        {months.map((name, i) => <option key={i} value={i + 1}>{name}</option>)}
      </select>
      <select aria-label={`${aria["aria-label"]} (year)`} className={select} value={y} onChange={(e) => set(Number(e.target.value), m)}>
        {years.map((yy) => <option key={yy} value={yy}>{yy}</option>)}
      </select>
    </div>
  );
}
