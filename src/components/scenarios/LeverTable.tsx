"use client";

import { NumericField } from "@/components/fields/NumericField";
import { LEVER_LABELS } from "@/store/actionLabels";
import { useModelStore } from "@/store/useModelStore";
import type { ScenarioLevers } from "@/types/model";
import { useT } from "@/i18n/locale";

const HINTS: Record<keyof ScenarioLevers, string> = {
  revenueLevelPct: "Every stream's volume or amount, up or down",
  growthChangePct: "−30 = every growth rate 30% slower",
  variableCostChangePct: "Direct and %-of-revenue costs",
  fixedCostChangePct: "Salaries, rent and other fixed costs",
  launchDelayMonths: "Streams starting after Month 1 slip by this much",
  dsoChangeDays: "Added to the days customers take to pay",
  capexChangePct: "Up-front investment overruns or savings",
};

/** What "worst" and "best" mean: adjustments applied on top of the base-case rules. */
export function LeverTable() {
  const t = useT();
  const scenarios = useModelStore((s) => s.state.scenarios);
  const update = useModelStore((s) => s.updateScenario);
  const keys = Object.keys(LEVER_LABELS) as (keyof ScenarioLevers)[];

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th className="py-1 text-start font-normal">{t("Assumption")}</th>
            <th className="w-32 px-2 text-end font-normal"><span className="me-1 inline-block size-2 rounded-full bg-series-2" />{t("Worst")}</th>
            <th className="w-20 px-2 text-end font-normal">{t("Base")}</th>
            <th className="w-32 px-2 text-end font-normal"><span className="me-1 inline-block size-2 rounded-full bg-series-3" />{t("Best")}</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => {
            const { label, unit } = LEVER_LABELS[k];
            const field = (id: "worst" | "best") => (
              <NumericField aria-label={`${id} ${label}`} value={scenarios[id][k]}
                unit={unit === "%" ? "rate" : unit === "days" ? "days" : "months"}
                integer={unit !== "%"} min={k === "launchDelayMonths" ? 0 : unit === "%" ? -100 : undefined} max={k === "launchDelayMonths" ? 24 : undefined}
                onCommit={(v) => update(id, { [k]: v })} />
            );
            return (
              <tr key={k} className="border-t border-border/60">
                <td className="py-1.5 pe-3">
                  <p className="text-sm">{t(label)}</p>
                  <p className="text-[11px] text-muted-foreground">{t(HINTS[k])}</p>
                </td>
                <td className="px-2 py-1.5">{field("worst")}</td>
                <td className="px-2 py-1.5 text-end text-xs text-muted-foreground">{t("as built")}</td>
                <td className="px-2 py-1.5">{field("best")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
