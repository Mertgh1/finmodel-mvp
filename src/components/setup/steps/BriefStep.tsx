"use client";

import { NumericField } from "@/components/fields/NumericField";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { currencySymbol } from "@/lib/format";
import { HORIZON_YEARS } from "@/setup/answers";
import { useSetupStore } from "@/store/useSetupStore";
import { ModelConfigSchema } from "@/types/model";
import { Question, QuestionCard } from "../Question";
import { useT } from "@/i18n/locale";

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "TRY", "AED", "SAR", "INR", "JPY", "CHF"];
const HorizonSchema = ModelConfigSchema.shape.horizonYears;

export function BriefStep() {
  const t = useT();
  const a = useSetupStore((s) => s.answers);
  const set = useSetupStore((s) => s.setAnswers);
  return (
    <div className="space-y-4">
      <QuestionCard title={t("Tell us about the business")}>
        <Question q={t("What is the business called?")}>
          <Input value={a.businessName} placeholder={t("e.g. Acme Coffee Roasters")}
            onChange={(e) => set((x) => ({ ...x, businessName: e.target.value }))} />
        </Question>
        <Question q={t("Describe the business in a few sentences.")}
          hint={t("What you sell, to whom, and how. The AI draft and the blind-spot review use this brief.")}>
          <textarea value={a.description} rows={4}
            placeholder={t("e.g. A specialty coffee roaster with one café, selling beans online by subscription and supplying offices with catering.")}
            onChange={(e) => set((x) => ({ ...x, description: e.target.value }))}
            className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" />
        </Question>
      </QuestionCard>

      <QuestionCard title={t("Model settings")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Question q={t("Which month does the plan start?")}>
            <input type="month" value={a.startDate} aria-label={t("Plan start month")}
              onChange={(e) => /^\d{4}-\d{2}$/.test(e.target.value) && set((x) => ({ ...x, startDate: e.target.value }))}
              className="h-8 w-full rounded-md border border-input bg-card px-2.5 text-sm shadow-xs" />
          </Question>
          <Question q={t("How many years should the model cover?")} hint={t("Every month of the horizon is modelled.")}>
            <NativeSelect aria-label={t("Horizon")} value={a.horizonYears}
              onChange={(e) => set((x) => ({ ...x, horizonYears: HorizonSchema.parse(Number(e.target.value)) }))}>
              {HORIZON_YEARS.map((y) => <option key={y} value={y}>{y} years ({y * 12} months)</option>)}
            </NativeSelect>
          </Question>
          <Question q={t("Which currency?")}>
            <NativeSelect aria-label={t("Currency")} value={a.currency} onChange={(e) => set((x) => ({ ...x, currency: e.target.value }))}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </NativeSelect>
          </Question>
          <Question q={t("How much cash does the business start with?")} hint={t("Founders' money or equity raised before Month 1.")}>
            <NumericField aria-label={t("Starting cash")} unit="currency" prefix={currencySymbol(a.currency)} min={0}
              value={a.initialCash} onCommit={(initialCash) => set((x) => ({ ...x, initialCash }))} />
          </Question>
        </div>
      </QuestionCard>
    </div>
  );
}
