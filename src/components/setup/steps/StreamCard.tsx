"use client";

import { Trash2 } from "lucide-react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { currencySymbol } from "@/lib/format";
import { SeasonPresetSchema, type StreamAnswer } from "@/setup/answers";
import { directCostsFor, SEASON_PRESETS } from "@/setup/defaults";
import { patchItem, useSetupStore } from "@/store/useSetupStore";
import { Choice, Question, QuestionCard, useSetupMonths } from "../Question";
import { UnitPicker } from "../UnitPicker";
import { DirectCostAnswers } from "./DirectCostAnswers";
import { useT } from "@/i18n/locale";

const KIND_WORDS = {
  units: { volume: "units or sessions sold", price: "price per unit", priceQ: "What is the price per unit or session?" },
  subscription: { volume: "paying customers", price: "monthly fee", priceQ: "What does each customer pay per month?" },
  monthly: { volume: "", price: "", priceQ: "" },
} as const;

/** The questions for one revenue stream, including what each sale costs. */
export function StreamCard({ stream, index, canRemove }: { stream: StreamAnswer; index: number; canRemove: boolean }) {
  const t = useT();
  const currency = useSetupStore((s) => s.answers.currency);
  const set = useSetupStore((s) => s.setAnswers);
  const months = useSetupMonths();
  const sym = currencySymbol(currency);
  const patch = (p: Partial<StreamAnswer>) => set(patchItem("streams", stream.id, p));
  const words = KIND_WORDS[stream.kind];

  return (
    <QuestionCard
      title={`${t("Revenue stream {n}", { n: index + 1 })}${stream.name ? `: ${stream.name}` : ""}`}
      actions={canRemove && (
        <Button variant="ghost" size="icon-sm" aria-label="Remove stream"
          onClick={() => set((a) => ({ ...a, streams: a.streams.filter((s) => s.id !== stream.id) }))}>
          <Trash2 className="text-muted-foreground" />
        </Button>
      )}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Question q={t("What do you call this revenue stream?")}>
          <Input value={stream.name} placeholder={t("e.g. Online sales")} onChange={(e) => patch({ name: e.target.value })} />
        </Question>
        <Question q={t("When does it start earning?")}>
          <MonthSelect aria-label="Stream start" months={months} value={stream.startMonth} onChange={(startMonth) => patch({ startMonth })} />
        </Question>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Question q={t("Is it a product or a service?")} hint={t("Sets typical direct costs: goods and handling for products, staff time and device upkeep for services.")}>
          <Choice label="Offering" value={stream.offering} onChange={(offering) => patch({ offering, directCosts: directCostsFor(offering) })}
            options={[{ value: "product", label: t("Product") }, { value: "service", label: t("Service") }]} />
        </Question>
        <Question q={t("Which business unit earns it?")}>
          <UnitPicker label="Business unit" value={stream.unitId} onChange={(unitId) => patch({ unitId })} />
        </Question>
      </div>

      <Question q={t("How do you charge for it?")}>
        <Choice label="Revenue model" value={stream.kind} onChange={(kind) => patch({ kind })} options={[
          { value: "units", label: t("Units × price"), hint: t("Products, orders, hours, tickets") },
          { value: "subscription", label: t("Subscriptions"), hint: t("Customers paying a monthly fee") },
          { value: "monthly", label: t("A monthly amount"), hint: t("Contracts, retainers, rough estimates") },
        ]} />
      </Question>

      {stream.kind === "monthly" ? (
        <Question q={t("How much revenue in its first month?")}>
          <NumericField aria-label="First month revenue" unit="currency" prefix={sym} min={0} value={stream.startAmount}
            onCommit={(startAmount) => patch({ startAmount })} />
        </Question>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Question q={t(`How many ${words.volume} in the first month?`)}>
            <NumericField aria-label="Starting volume" unit="count" min={0} value={stream.startVolume}
              onCommit={(startVolume) => patch({ startVolume })} />
          </Question>
          <Question q={t(words.priceQ)}>
            <NumericField aria-label="Price" unit="currency" prefix={sym} min={0} value={stream.price}
              onCommit={(price) => patch({ price })} />
          </Question>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Question q={t(`How fast will ${stream.kind === "monthly" ? "it" : words.volume} grow?`)}
          hint={t("Your growth rule. You can add slow-downs or step changes later on the input pages.")}>
          <div className="flex gap-2">
            <NumericField aria-label="Growth rate" unit="rate" min={-100} className="w-28" value={stream.growthPct}
              onCommit={(growthPct) => patch({ growthPct })} />
            <NativeSelect aria-label="Growth period" className="flex-1" value={stream.growthBasis}
              onChange={(e) => patch({ growthBasis: e.target.value === "annual_smooth" ? "annual_smooth" : "monthly" })}>
              <option value="monthly">{t("per month")}</option>
              <option value="annual_smooth">{t("per year")}</option>
            </NativeSelect>
          </div>
        </Question>
        {stream.kind !== "monthly" && (
          <Question q={t(`Will the ${words.price} rise each year?`)} hint={t("Applied once a year from the stream's start.")}>
            <NumericField aria-label="Yearly price increase" unit="rate" min={-100} value={stream.priceRaisePct}
              onCommit={(priceRaisePct) => patch({ priceRaisePct })} />
          </Question>
        )}
      </div>

      <Question q={t("Is it seasonal?")}>
        <NativeSelect aria-label="Seasonality" value={stream.season}
          onChange={(e) => patch({ season: SeasonPresetSchema.parse(e.target.value) })}>
          {SeasonPresetSchema.options.map((s) => <option key={s} value={s}>{t(SEASON_PRESETS[s].label)}</option>)}
        </NativeSelect>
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
