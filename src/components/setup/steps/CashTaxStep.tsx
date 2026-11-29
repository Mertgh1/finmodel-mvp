"use client";

import { NumericField } from "@/components/fields/NumericField";
import { currencySymbol } from "@/lib/format";
import { useSetupStore } from "@/store/useSetupStore";
import { Question, QuestionCard } from "../Question";
import { useT } from "@/i18n/locale";

export function CashTaxStep() {
  const t = useT();
  const a = useSetupStore((s) => s.answers);
  const set = useSetupStore((s) => s.setAnswers);
  return (
    <QuestionCard title={t("Cash timing and tax")}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Question q={t("How many days until customers pay you?")} hint={t("0 for card or cash sales; 30–60 is common for invoices. Slower payment ties up cash.")}>
          <NumericField aria-label="Days to get paid" unit="days" min={0} max={365} value={a.dsoDays}
            onCommit={(dsoDays) => set((x) => ({ ...x, dsoDays }))} />
        </Question>
        <Question q={t("How many days do you take to pay suppliers?")} hint={t("Applies to direct costs. Paying later keeps cash in the business longer.")}>
          <NumericField aria-label="Days to pay suppliers" unit="days" min={0} max={365} value={a.dpoDays}
            onCommit={(dpoDays) => set((x) => ({ ...x, dpoDays }))} />
        </Question>
        <Question q={t("What corporate tax rate applies?")} hint={t("Charged only in profitable months.")}>
          <NumericField aria-label="Tax rate" unit="rate" min={0} max={100} value={a.taxPct}
            onCommit={(taxPct) => set((x) => ({ ...x, taxPct }))} />
        </Question>
        <Question q={t("What is the least cash you want in the bank?")} hint={t("The cash monitor warns you about any month forecast below this buffer.")}>
          <NumericField aria-label="Minimum cash buffer" unit="currency" prefix={currencySymbol(a.currency)} min={0} value={a.minCashBuffer}
            onCommit={(minCashBuffer) => set((x) => ({ ...x, minCashBuffer }))} />
        </Question>
      </div>
    </QuestionCard>
  );
}
