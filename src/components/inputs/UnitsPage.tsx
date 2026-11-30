"use client";

import { Building2, Plus, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { TextField } from "@/components/fields/TextField";
import { PageShell, Surface } from "@/components/shell/PageShell";
import { AddButton } from "@/components/studio/ItemCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buildDashboard } from "@/engine/dashboard";
import { formatCurrencyCompact, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { newBusinessUnit } from "@/store/factories";
import { useModelStore } from "@/store/useModelStore";
import { useT } from "@/i18n/locale";

/** Business units / cost centers, each with its live P&L headline and what is assigned to it. */
export function UnitsPage() {
  const t = useT();
  const state = useModelStore((s) => s.state);
  const calc = useModelStore((s) => s.calculated);
  const update = useModelStore((s) => s.updateItem);
  const remove = useModelStore((s) => s.removeItem);
  const addItem = useModelStore((s) => s.addItem);
  const units = useMemo(() => new Map(buildDashboard(calc).units.map((u) => [u.id, u])), [calc]);
  const cur = state.config.currency;
  const count = (id: string) => [
    [state.revenueDrivers.filter((d) => d.deployments.some((x) => x.unitId === id)).length, "drivers"],
    [state.costDrivers.filter((d) => d.unitId === id).length, "costs"],
    [state.payroll.filter((d) => d.unitId === id).length, "roles"],
    [state.assets.filter((d) => d.unitId === id).length, "assets"],
  ] as const;

  return (
    <PageShell intro={t("Business units are your profit centers (a clinic, a shop, an online channel). Every driver, cost, role and asset belongs to one, so each gets its own P&L. The central unit holds shared costs. Removing a unit moves its items to the central unit.")}>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {state.businessUnits.map((u) => {
          const s = units.get(u.id);
          return (
            <Surface key={u.id} className={cn(u.central && "bg-muted/40")}>
              <div className="flex items-center gap-2 pt-4">
                <div className="flex size-9 items-center justify-center rounded-xl bg-accent text-accent-foreground"><Building2 className="size-4" /></div>
                <TextField aria-label={t("Unit name")} value={u.name} onCommit={(name) => update("businessUnits", u.id, { name })}
                  className="h-8 flex-1 border-transparent text-[15px] font-semibold shadow-none hover:border-input" />
                {u.central ? <Badge variant="secondary">{t("Central")}</Badge> : (
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${u.name}`} onClick={() => remove("businessUnits", u.id)}>
                    <Trash2 className="text-muted-foreground" />
                  </Button>
                )}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <div><p className="text-[11px] text-muted-foreground">{t("Revenue")}</p><p className="font-semibold tabular-nums">{formatCurrencyCompact(s?.revenue ?? 0, cur)}</p></div>
                <div><p className="text-[11px] text-muted-foreground">{t("EBITDA")}</p>
                  <p className={cn("font-semibold tabular-nums", (s?.ebitda ?? 0) < 0 && "text-destructive")}>{formatCurrencyCompact(s?.ebitda ?? 0, cur)}</p></div>
                <div><p className="text-[11px] text-muted-foreground">{t("Share of revenue")}</p><p className="font-semibold tabular-nums">{formatPercent(s?.share ?? 0)}</p></div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{count(u.id).map(([n, w]) => t(`{n} ${w}`, { n })).join(" · ")}</p>
            </Surface>
          );
        })}
      </div>
      <AddButton onClick={() => addItem("businessUnits", newBusinessUnit())}><Plus /> {t("Add a business unit")}</AddButton>
    </PageShell>
  );
}
