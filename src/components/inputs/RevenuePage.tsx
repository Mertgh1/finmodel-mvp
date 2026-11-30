"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { CopilotBar } from "@/components/CopilotBar";
import { KpiStrip } from "@/components/model/KpiStrip";
import { ImportButton } from "@/components/import/ImportButton";
import { PageShell } from "@/components/shell/PageShell";
import { OFFERING_LABELS, REVENUE_TYPE_LABELS } from "@/components/studio/labels";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { buildDashboard } from "@/engine/dashboard";
import { defaultUnitId, newRevenueDriver } from "@/store/factories";
import { useModelStore } from "@/store/useModelStore";
import { OfferingSchema, RevenueDriverTypeSchema } from "@/types/model";
import { UnitFilter } from "./pickers";
import { RevenueCard } from "./RevenueCard";
import { useT } from "@/i18n/locale";

export function RevenuePage() {
  const t = useT();
  const state = useModelStore((s) => s.state);
  const calc = useModelStore((s) => s.calculated);
  const addItem = useModelStore((s) => s.addItem);
  const [unit, setUnit] = useState("all");
  const [open, setOpen] = useState(false);
  const economics = useMemo(() => new Map(buildDashboard(calc).drivers.map((d) => [d.id, d])), [calc]);
  const drivers = state.revenueDrivers.filter((d) => unit === "all" || d.deployments.some((x) => x.unitId === unit));
  const add = (offering: "product" | "service", type: (typeof RevenueDriverTypeSchema.options)[number]) => {
    addItem("revenueDrivers", newRevenueDriver(offering, type, unit === "all" ? defaultUnitId(state) : unit));
    setOpen(false);
  };

  return (
    <PageShell
      intro={t("Design each way you earn money as a driver: a product or a service, priced per unit, per session, as a subscription or as a monthly amount, with its own direct costs. Dedicate each driver to a business unit.")}
      actions={<>
        <ImportButton focus="drivers" />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild><Button><Plus /> {t("Add driver")}</Button></PopoverTrigger>
          <PopoverContent align="end" className="w-64 p-1.5">
            {OfferingSchema.options.map((o) => (
              <div key={o} className="py-1">
                <p className="px-2 pb-1 text-[11px] font-semibold text-muted-foreground">{t(OFFERING_LABELS[o])}</p>
                {RevenueDriverTypeSchema.options.map((x) => (
                  <Button key={x} variant="ghost" size="sm" className="w-full justify-start" onClick={() => add(o, x)}>{t(REVENUE_TYPE_LABELS[x])}</Button>
                ))}
              </div>
            ))}
          </PopoverContent>
        </Popover>
      </>}>
      <KpiStrip />
      <CopilotBar />
      <UnitFilter value={unit} onChange={setUnit} />
      <div className="grid gap-4">
        {drivers.map((d) => <RevenueCard key={d.id} driver={d} economics={economics.get(d.id)} />)}
      </div>
      {drivers.length === 0 && <p className="text-sm text-muted-foreground">{t("No revenue drivers in this unit yet.")}</p>}
    </PageShell>
  );
}
