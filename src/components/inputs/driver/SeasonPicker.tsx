"use client";

import { NumericField } from "@/components/fields/NumericField";
import { Segmented } from "@/components/ui/segmented";
import { useLocaleStore, useT } from "@/i18n/locale";
import { cn } from "@/lib/utils";
import type { Season } from "@/types/model";

const PRESETS: { id: string; label: string; season: Season | null }[] = [
  { id: "none", label: "None", season: null },
  { id: "summer", label: "Summer high", season: { onMonths: [5, 6, 7], offMonths: [0, 1], onPct: 25, offPct: 15 } },
  { id: "winter", label: "Winter high", season: { onMonths: [10, 11, 0], offMonths: [5, 6, 7], onPct: 25, offPct: 20 } },
  { id: "holiday", label: "Holiday peak", season: { onMonths: [10, 11], offMonths: [0, 1], onPct: 35, offPct: 15 } },
  { id: "quiet-summer", label: "Quiet summer", season: { onMonths: [], offMonths: [6, 7], onPct: 0, offPct: 30 } },
];

type State = "normal" | "on" | "off";

/** Click months to cycle normal → on-season → off-season, and set how strong each season is. */
export function SeasonPicker({ season, onChange }: { season: Season | null; onChange: (s: Season | null) => void }) {
  const t = useT();
  const locale = useLocaleStore((s) => s.locale);
  const fmt = new Intl.DateTimeFormat(locale === "ar" ? "ar" : "en-US", { month: "short", timeZone: "UTC" });
  const s: Season = season ?? { onMonths: [], offMonths: [], onPct: 20, offPct: 20 };
  const stateOf = (m: number): State => (s.onMonths.includes(m) ? "on" : s.offMonths.includes(m) ? "off" : "normal");
  const cycle = (m: number) => {
    const next: State = { normal: "on", on: "off", off: "normal" }[stateOf(m)] as State;
    const onMonths = s.onMonths.filter((x) => x !== m);
    const offMonths = s.offMonths.filter((x) => x !== m);
    if (next === "on") onMonths.push(m);
    if (next === "off") offMonths.push(m);
    onChange(onMonths.length || offMonths.length ? { ...s, onMonths: onMonths.sort((a, b) => a - b), offMonths: offMonths.sort((a, b) => a - b) } : null);
  };
  const presetId = PRESETS.find((p) => JSON.stringify(p.season) === JSON.stringify(season))?.id ?? "custom";

  return (
    <div className="space-y-2.5">
      <Segmented label={t("Season pattern")} size="xs" value={presetId}
        onChange={(id) => { const p = PRESETS.find((x) => x.id === id); if (p) onChange(p.season); }}
        options={[...PRESETS.map((p) => ({ value: p.id, label: t(p.label) })), ...(presetId === "custom" ? [{ value: "custom", label: t("Custom") }] : [])]} />
      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
        {Array.from({ length: 12 }, (_, m) => {
          const st = stateOf(m);
          return (
            <button key={m} type="button" onClick={() => cycle(m)} aria-pressed={st !== "normal"}
              aria-label={`${fmt.format(new Date(Date.UTC(2000, m, 1)))}: ${t(st === "on" ? "On-season" : st === "off" ? "Off-season" : "Normal")}`}
              className={cn("rounded-lg border py-1.5 text-[11px] font-medium transition-colors",
                st === "on" && "border-transparent bg-primary text-primary-foreground",
                st === "off" && "border-transparent bg-secondary text-muted-foreground line-through decoration-1",
                st === "normal" && "bg-card hover:bg-muted")}>
              {fmt.format(new Date(Date.UTC(2000, m, 1)))}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        <label className="flex items-center gap-2">
          <span className="inline-block size-2.5 rounded-sm bg-primary" /> {t("On-season sells")}
          <NumericField aria-label={t("On-season uplift")} unit="rate" min={0} max={500} className="w-20" value={s.onPct}
            onCommit={(onPct) => onChange({ ...s, onPct })} /> {t("more")}
        </label>
        <label className="flex items-center gap-2">
          <span className="inline-block size-2.5 rounded-sm bg-secondary" /> {t("Off-season sells")}
          <NumericField aria-label={t("Off-season drop")} unit="rate" min={0} max={100} className="w-20" value={s.offPct}
            onCommit={(offPct) => onChange({ ...s, offPct })} /> {t("less")}
        </label>
        <span className="text-muted-foreground">{t("Click a month: normal → on-season → off-season.")}</span>
      </div>
    </div>
  );
}
