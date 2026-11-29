"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { CENTRAL_UNIT } from "@/setup/answers";
import { useSetupStore } from "@/store/useSetupStore";
import { useT } from "@/i18n/locale";

/** Business unit (cost center) selector for setup answers, including the central unit. */
export function UnitPicker({ value, onChange, label, includeCentral = true }: {
  value: string; onChange: (id: string) => void; label: string; includeCentral?: boolean;
}) {
  const units = useSetupStore((s) => s.answers.units);
  const t = useT();
  const options = includeCentral ? [...units, CENTRAL_UNIT] : units;
  return (
    <NativeSelect aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((u) => <option key={u.id} value={u.id}>{u.name || t("Unnamed unit")}</option>)}
    </NativeSelect>
  );
}
