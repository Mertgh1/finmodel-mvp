"use client";

import { Plus, Trash2 } from "lucide-react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { SeasonPicker } from "@/components/inputs/driver/SeasonPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { RAMP_PRESETS } from "@/engine/ramp";
import { useT } from "@/i18n/locale";
import { currencySymbol } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StreamAnswer } from "@/setup/answers";
import { directCostsFor, matureFor } from "@/setup/defaults";
import { patchItem, useSetupStore } from "@/store/useSetupStore";
import { RampShapeSchema } from "@/types/model";
import { Choice, Question, QuestionCard, useSetupMonths } from "../Question";
import { UnitPicker } from "../UnitPicker";
import { DirectCostAnswers } from "./DirectCostAnswers";

const SHAPES = { fast_then_slow: "Fast, then slower", s_curve: "S-curve", linear: "Steady" } as const;

/** The questions for one revenue stream: where and when it opens, how it ramps up, its season, price and direct costs. */
export function StreamCard({ stream, index, canRemove }: { stream: StreamAnswer; index: number; canRemove: boolean }) {
  const t = useT();
  const currency = useSetupStore((s) => s.answers.currency);
  const units = useSetupStore((s) => s.answers.units);
  const set = useSetupStore((s) => s.setAnswers);
  const months = useSetupMonths();
  const sym = currencySymbol(currency);
  const patch = (p: Partial<StreamAnswer>) => set(patchItem("streams", stream.id, p));
  const setOpening = (i: number, p: Partial<StreamAnswer["openings"][number]>) =>
    patch({ openings: stream.openings.map((o, j) => (j === i ? { ...o, ...p } : o)) });
  const free = units.filter((u) => !stream.openings.some((o) => o.unitId === u.id));
  const monthly = stream.kind === "monthly";
  const matureQ = monthly ? t("How much revenue does one unit make per month once mature?")
    : stream.kind === "subscription" ? t("How many paying customers does one unit have once mature?")
    : t("How many units or sessions does one unit sell per month once mature?");
  const activePreset = RAMP_PRESETS.find((p) => p.ramp.startPct === stream.startPct && p.ramp.monthsToMature === stream.monthsToMature
    && p.ramp.shape === stream.shape && p.ramp.matureGrowthPct === stream.matureGrowthPct)?.id;

  return (
    <QuestionCard
      title={`${t("Revenue stream {n}", { n: index + 1 })}${stream.name ? `: ${stream.name}` : ""}`}
      actions={canRemove && (
        <Button variant="ghost" size="icon-sm" aria-label={t("Remove")}
          onClick={() => set((a) => ({ ...a, streams: a.streams.filter((s) => s.id !== stream.id) }))}>
          <Trash2 className="text-muted-foreground" />
        </Button>
      )}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Question q={t("What do you call this revenue stream?")}>
          <Input value={stream.name} placeholder={t("e.g. Online sales")} onChange={(e) => patch({ name: e.target.value })} />
        </Question>
        <Question q={t("Is it a product or a service?")} hint={t("Sets typical direct costs: goods and handling for products, staff time and device upkeep for services.")}>
          <Choice label={t("Offering")} value={stream.offering} onChange={(offering) => patch({ offering, directCosts: directCostsFor(offering) })}
            options={[{ value: "product", label: t("Product") }, { value: "service", label: t("Service") }]} />
        </Question>
      </div>

      <Question q={t("How do you charge for it?")}>
        <Choice label={t("Revenue model")} value={stream.kind} onChange={(kind) => patch({ kind, mature: matureFor(kind, stream.offering) })} options={[
          { value: "units", label: t("Units × price"), hint: t("Products, orders, hours, tickets") },
          { value: "subscription", label: t("Subscriptions"), hint: t("Customers paying a monthly fee") },
          { value: "monthly", label: t("A monthly amount"), hint: t("Contracts, retainers, rough estimates") },
        ]} />
      </Question>

      <Question q={t("Which business units sell it, and when does each open?")}
        hint={t("Fill the stream once and use it in several units. Size 80% = a smaller site selling 80% of the reference.")}>
        <div className="space-y-2">
          {stream.openings.map((o, i) => (
            <div key={o.unitId} className="grid grid-cols-[minmax(0,1fr)_11rem_6.5rem_2rem] items-center gap-2">
              <UnitPicker label={t("Business unit")} value={o.unitId}
                onChange={(unitId) => !stream.openings.some((x, j) => j !== i && x.unitId === unitId) && setOpening(i, { unitId })} />
              <MonthSelect aria-label={t("Opens in")} months={months} value={o.openMonth} onChange={(openMonth) => setOpening(i, { openMonth })} />
              <NumericField aria-label={t("Size")} unit="rate" min={0} max={1000} value={o.scalePct} onCommit={(scalePct) => setOpening(i, { scalePct })} />
              <Button variant="ghost" size="icon-sm" aria-label={t("Remove")} disabled={stream.openings.length === 1}
                onClick={() => patch({ openings: stream.openings.filter((_, j) => j !== i) })}><Trash2 className="text-muted-foreground" /></Button>
            </div>
          ))}
          {free.length > 0 && (
            <Button variant="outline" size="xs" className="rounded-full"
              onClick={() => patch({ openings: [...stream.openings, { unitId: free[0].id, openMonth: stream.openings.at(-1)!.openMonth, scalePct: 100 }] })}>
              <Plus /> {t("Sell in another unit")}
            </Button>
          )}
        </div>
      </Question>

      <div className="grid gap-4 sm:grid-cols-2">
        <Question q={matureQ} hint={t("The level a unit reaches after its ramp-up, at 100% size.")}>
          <NumericField aria-label={t("Mature level")} unit={monthly ? "currency" : "count"} prefix={monthly ? sym : undefined} min={0}
            value={stream.mature} onCommit={(mature) => patch({ mature })} />
        </Question>
        {!monthly && (
          <Question q={stream.kind === "subscription" ? t("What does each customer pay per month?") : t("What is the price per unit or session?")}>
            <div className="flex items-center gap-2">
              <NumericField aria-label={t("Price")} unit="currency" prefix={sym} min={0} className="flex-1" value={stream.price} onCommit={(price) => patch({ price })} />
              <NumericField aria-label={t("Yearly price increase")} unit="rate" min={-100} className="w-24" value={stream.priceRaisePct}
                onCommit={(priceRaisePct) => patch({ priceRaisePct })} />
              <span className="text-xs text-muted-foreground">{t("/ year")}</span>
            </div>
          </Question>
        )}
      </div>

      <Question q={t("How does a newly opened unit ramp up?")} hint={t("New sites start lower, grow fast at first and then level off. Pick a profile, then adjust.")}>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {RAMP_PRESETS.map((p) => (
              <button key={p.id} type="button" title={t(p.hint)} onClick={() => patch(p.ramp)}
                className={cn("rounded-full border px-3 py-1 text-xs", activePreset === p.id ? "border-primary bg-accent font-medium text-accent-foreground" : "bg-card hover:bg-muted")}>
                {t(p.label)}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1"><span className="block text-[11px] text-muted-foreground">{t("Opens at (% of mature)")}</span>
              <NumericField aria-label={t("Opens at (% of mature)")} unit="rate" min={0} max={100} value={stream.startPct} onCommit={(startPct) => patch({ startPct })} /></label>
            <label className="space-y-1"><span className="block text-[11px] text-muted-foreground">{t("Months to reach maturity")}</span>
              <NumericField aria-label={t("Months to reach maturity")} unit="months" integer min={0} max={60} value={stream.monthsToMature}
                onCommit={(monthsToMature) => patch({ monthsToMature })} /></label>
            <label className="space-y-1"><span className="block text-[11px] text-muted-foreground">{t("Growth once mature (per year)")}</span>
              <NumericField aria-label={t("Growth once mature (per year)")} unit="rate" min={-100} max={1000} value={stream.matureGrowthPct}
                onCommit={(matureGrowthPct) => patch({ matureGrowthPct })} /></label>
          </div>
          <Segmented label={t("Ramp-up curve")} size="xs" value={stream.shape} onChange={(shape) => patch({ shape })}
            options={RampShapeSchema.options.map((s) => ({ value: s, label: t(SHAPES[s]) }))} />
        </div>
      </Question>

      <Question q={t("Is it seasonal?")} hint={t("Mark the months that sell more (on-season) and less (off-season).")}>
        <SeasonPicker season={stream.season} onChange={(season) => patch({ season })} />
      </Question>

      <Question q={t("What does each sale cost you directly?")}
        hint={stream.offering === "service"
          ? t("e.g. technician time (hourly rate × minutes per session), consumables, device maintenance, commission.")
          : t("e.g. product cost, handling & packaging, delivery, payment fees.")}>
        <DirectCostAnswers stream={stream} />
      </Question>
    </QuestionCard>
  );
}
