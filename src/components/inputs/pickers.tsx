"use client";

import { COST_CATEGORY_LABELS } from "@/components/studio/labels";
import { NativeSelect } from "@/components/ui/native-select";
import { useModelStore } from "@/store/useModelStore";
import { CostCategorySchema, type CostCategory } from "@/types/model";
import { useT } from "@/i18n/locale";

/** Business unit / cost center selector over the model's units. */
export function UnitSelect({ value, onChange, label }: { value: string; onChange: (id: string) => void; label: string }) {
  const units = useModelStore((s) => s.state.businessUnits);
  return (
    <NativeSelect aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {units.map((u) => <option key={u.id} value={u.id}>{u.name}{u.central ? " (central)" : ""}</option>)}
    </NativeSelect>
  );
}

export function CategorySelect({ value, onChange, label }: { value: CostCategory; onChange: (c: CostCategory) => void; label: string }) {
  const t = useT();
  return (
    <NativeSelect aria-label={label} value={value} onChange={(e) => onChange(CostCategorySchema.parse(e.target.value))}>
      {CostCategorySchema.options.map((c) => <option key={c} value={c}>{t(COST_CATEGORY_LABELS[c])}</option>)}
    </NativeSelect>
  );
}

/** Filter chips: all units, or one. */
export function UnitFilter({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const t = useT();
  const units = useModelStore((s) => s.state.businessUnits);
  const chips = [{ id: "all", name: t("All units") }, ...units];
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("Filter by business unit")}>
      {chips.map((u) => (
        <button key={u.id} type="button" role="radio" aria-checked={value === u.id} onClick={() => onChange(u.id)}
          className={`rounded-full border px-3 py-1 text-xs transition-colors ${value === u.id
            ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground/80 hover:bg-muted"}`}>
          {u.name}
        </button>
      ))}
    </div>
  );
}
