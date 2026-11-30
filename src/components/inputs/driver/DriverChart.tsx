"use client";

import { LineChart } from "@/components/charts/LineChart";
import { useT } from "@/i18n/locale";
import { formatCurrencyCompact, formatNumber } from "@/lib/format";
import { useModelStore } from "@/store/useModelStore";

const COLORS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--series-${n})`);

/** Live preview: each unit's monthly sales of this driver, so openings and ramp-ups are visible. */
export function DriverChart({ driverId, show }: { driverId: string; show: "revenue" | "units" }) {
  const t = useT();
  const calc = useModelStore((s) => s.calculated);
  const units = useModelStore((s) => s.state.businessUnits);
  const currency = useModelStore((s) => s.state.config.currency);
  const line = calc.schedules.revenue.byDriver.find((d) => d.id === driverId);
  if (!line) return null;
  const series = line.byUnit.map((u, i) => ({
    id: u.unitId,
    label: units.find((x) => x.id === u.unitId)?.name ?? u.unitId,
    values: show === "revenue" ? u.revenue : u.units,
    color: COLORS[i % COLORS.length],
  }));
  return (
    <LineChart ariaLabel={t("Monthly sales by business unit")} months={calc.months} height={210}
      format={(v) => (show === "revenue" ? formatCurrencyCompact(v, currency) : formatNumber(v))} series={series} />
  );
}
