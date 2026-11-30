"use client";

import { Plus, Trash2 } from "lucide-react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/locale";
import { useModelStore } from "@/store/useModelStore";
import type { Deployment, RevenueDriver } from "@/types/model";
import { UnitSelect } from "../pickers";

/** Which business units sell this driver, when each one opens, and its size vs the reference. */
export function UnitsSoldEditor({ driver, onChange }: { driver: RevenueDriver; onChange: (deployments: Deployment[], label: string) => void }) {
  const t = useT();
  const units = useModelStore((s) => s.state.businessUnits);
  const free = units.filter((u) => !driver.deployments.some((x) => x.unitId === u.id));
  const name = (id: string) => units.find((u) => u.id === id)?.name ?? id;
  const set = (i: number, p: Partial<Deployment>, label: string) =>
    onChange(driver.deployments.map((x, j) => (j === i ? { ...x, ...p } : x)), label);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[minmax(0,1fr)_10rem_6.5rem_2rem] gap-2 px-1 text-[11px] text-muted-foreground">
        <span>{t("Business unit")}</span><span>{t("Opens in")}</span><span>{t("Size")}</span><span />
      </div>
      {driver.deployments.map((x, i) => (
        <div key={x.unitId} className="grid grid-cols-[minmax(0,1fr)_10rem_6.5rem_2rem] items-center gap-2">
          <UnitSelect label={t("Business unit")} value={x.unitId}
            onChange={(unitId) => {
              if (driver.deployments.some((y, j) => j !== i && y.unitId === unitId)) return;
              set(i, { unitId }, `Moved ${driver.name} from ${name(x.unitId)} to ${name(unitId)}`);
            }} />
          <MonthSelect aria-label={t("Opens in")} value={x.openMonth}
            onChange={(openMonth) => set(i, { openMonth }, `${driver.name} opens in ${name(x.unitId)} in M${openMonth + 1}`)} />
          <NumericField aria-label={t("Size")} unit="rate" min={0} max={1000} value={x.scalePct}
            onCommit={(scalePct) => set(i, { scalePct }, `Set ${driver.name} size in ${name(x.unitId)} to ${scalePct}%`)} />
          <Button variant="ghost" size="icon-sm" aria-label={t("Remove")} disabled={driver.deployments.length === 1}
            onClick={() => onChange(driver.deployments.filter((_, j) => j !== i), `Stopped selling ${driver.name} in ${name(x.unitId)}`)}>
            <Trash2 className="text-muted-foreground" />
          </Button>
        </div>
      ))}
      {free.length > 0 && (
        <Button variant="outline" size="xs" className="rounded-full"
          onClick={() => {
            const last = driver.deployments.at(-1)!;
            const next: Deployment = { unitId: free[0].id, openMonth: last.openMonth, scalePct: 100 };
            onChange([...driver.deployments, next], `Added ${driver.name} to ${free[0].name}`);
          }}>
          <Plus /> {t("Sell in another unit")}
        </Button>
      )}
      <p className="text-[11px] text-muted-foreground">
        {t("Size 100% = the same volume as the reference; 80% = a smaller site. Each unit ramps up from its own opening month.")}
      </p>
    </div>
  );
}
