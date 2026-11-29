"use client";

import type * as React from "react";
import { useModelStore } from "@/store/useModelStore";
import { HORIZON_YEARS, ModelConfigSchema } from "@/types/model";
import { useT } from "@/i18n/locale";

const HorizonSchema = ModelConfigSchema.shape.horizonYears;

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "CHF", "INR", "TRY"];

function Pill({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex h-8 items-center gap-1.5 rounded-full border bg-card/80 pe-1 ps-3 text-xs shadow-xs focus-within:ring-[3px] focus-within:ring-ring/50">
      <span className="whitespace-nowrap text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

/** Model frame always at hand: horizon, start month and currency. */
export function ConfigPills() {
  const t = useT();
  const config = useModelStore((s) => s.state.config);
  const updateConfig = useModelStore((s) => s.updateConfig);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Pill label={t("Horizon")}>
        <select
          aria-label="Model horizon"
          value={config.horizonYears}
          onChange={(e) => updateConfig({ horizonYears: HorizonSchema.parse(Number(e.target.value)) })}
          className="h-6 rounded-full bg-muted/60 px-2 text-xs font-medium outline-none"
        >
          {HORIZON_YEARS.map((y) => <option key={y} value={y}>{t("{y} years ({m} months)", { y, m: y * 12 })}</option>)}
        </select>
      </Pill>
      <Pill label={t("Starts")}>
        <input
          type="month"
          aria-label="Model start month"
          value={config.startDate}
          onChange={(e) => /^\d{4}-\d{2}$/.test(e.target.value) && updateConfig({ startDate: e.target.value })}
          className="h-6 w-32 rounded-full bg-muted/60 px-2 text-xs font-medium outline-none"
        />
      </Pill>
      <Pill label={t("Currency")}>
        <select
          aria-label={t("Currency")}
          value={config.currency}
          onChange={(e) => updateConfig({ currency: e.target.value })}
          className="h-6 rounded-full bg-muted/60 px-2 text-xs font-medium outline-none"
        >
          {(CURRENCIES.includes(config.currency) ? CURRENCIES : [config.currency, ...CURRENCIES]).map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </Pill>
    </div>
  );
}
