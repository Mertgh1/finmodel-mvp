"use client";

import type * as React from "react";
import { NumericField } from "@/components/fields/NumericField";
import { currencySymbol } from "@/lib/format";
import { useModelStore } from "@/store/useModelStore";
import { HORIZON_YEARS, ModelConfigSchema } from "@/types/model";

const HorizonSchema = ModelConfigSchema.shape.horizonYears;

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "CHF", "INR", "TRY"];

function Pill({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex h-8 items-center gap-1.5 rounded-full border bg-card pr-1 pl-3 text-xs shadow-xs focus-within:ring-[3px] focus-within:ring-ring/50">
      <span className="whitespace-nowrap text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

const pillInput = "h-6 rounded-full border-transparent bg-muted/60 text-xs shadow-none focus-visible:ring-0";

/** Inline-editable model config: Currency, Tax Rate, DSO, DPO, Initial Cash. */
export function ConfigPills() {
  const config = useModelStore((s) => s.state.config);
  const updateConfig = useModelStore((s) => s.updateConfig);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Pill label="Horizon">
        <select
          aria-label="Model horizon"
          value={config.horizonYears}
          onChange={(e) => updateConfig({ horizonYears: HorizonSchema.parse(Number(e.target.value)) })}
          className="h-6 rounded-full bg-muted/60 px-2 text-xs font-medium outline-none"
        >
          {HORIZON_YEARS.map((y) => <option key={y} value={y}>{y} years ({y * 12} months)</option>)}
        </select>
      </Pill>
      <Pill label="Starts">
        <input
          type="month"
          aria-label="Model start month"
          value={config.startDate}
          onChange={(e) => /^\d{4}-\d{2}$/.test(e.target.value) && updateConfig({ startDate: e.target.value })}
          className="h-6 w-32 rounded-full bg-muted/60 px-2 text-xs font-medium outline-none"
        />
      </Pill>
      <Pill label="Currency">
        <select
          aria-label="Currency"
          value={config.currency}
          onChange={(e) => updateConfig({ currency: e.target.value })}
          className="h-6 rounded-full bg-muted/60 px-2 text-xs font-medium outline-none"
        >
          {(CURRENCIES.includes(config.currency) ? CURRENCIES : [config.currency, ...CURRENCIES]).map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </Pill>
      <Pill label="Tax rate">
        <NumericField aria-label="Corporate tax rate" unit="percent" min={0} max={100} value={config.corporateTaxRate}
          onCommit={(corporateTaxRate) => updateConfig({ corporateTaxRate })} className="w-20" inputClassName={pillInput} />
      </Pill>
      <Pill label="DSO">
        <NumericField aria-label="Days sales outstanding" unit="days" min={0} value={config.dsoDays}
          onCommit={(dsoDays) => updateConfig({ dsoDays })} className="w-24" inputClassName={pillInput} />
      </Pill>
      <Pill label="DPO">
        <NumericField aria-label="Days payables outstanding" unit="days" min={0} value={config.dpoDays}
          onCommit={(dpoDays) => updateConfig({ dpoDays })} className="w-24" inputClassName={pillInput} />
      </Pill>
      <Pill label="Initial cash">
        <NumericField aria-label="Initial cash" unit="currency" prefix={currencySymbol(config.currency)} value={config.initialCash}
          onCommit={(initialCash) => updateConfig({ initialCash })} className="w-32" inputClassName={pillInput} />
      </Pill>
    </div>
  );
}
