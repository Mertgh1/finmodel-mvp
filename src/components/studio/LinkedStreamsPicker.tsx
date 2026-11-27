"use client";

import { useModelStore } from "@/store/useModelStore";

interface LinkedStreamsPickerProps {
  selected: string[];
  /** Per-unit costs can only follow streams that sell units (price × volume). */
  unitStreamsOnly: boolean;
  onChange: (ids: string[]) => void;
}

/** "Follows: ☑ Online ☐ Store …": which revenue streams a variable cost is tied to. None ticked = all. */
export function LinkedStreamsPicker({ selected, unitStreamsOnly, onChange }: LinkedStreamsPickerProps) {
  const streams = useModelStore((s) => s.state.revenueDrivers).filter(
    (d) => !unitStreamsOnly || d.type === "unit_price_volume",
  );
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <fieldset className="space-y-1">
      <legend className="text-xs text-muted-foreground">
        Follows {selected.length === 0 ? <span className="font-medium text-foreground">all {unitStreamsOnly ? "unit sales" : "revenue"}</span> : "these streams"}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {streams.map((s) => (
          <label key={s.id} className="flex cursor-pointer items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs has-[:checked]:border-emerald-400 has-[:checked]:bg-emerald-50 dark:has-[:checked]:bg-emerald-950/40">
            <input type="checkbox" className="size-3" checked={selected.includes(s.id)} onChange={() => toggle(s.id)} />
            {s.name}
          </label>
        ))}
        {streams.length === 0 && <span className="text-xs text-muted-foreground">No matching revenue streams yet.</span>}
      </div>
    </fieldset>
  );
}
