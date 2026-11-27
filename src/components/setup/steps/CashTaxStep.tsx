"use client";

import { NumericField } from "@/components/fields/NumericField";
import { useSetupStore } from "@/store/useSetupStore";
import { Question, QuestionCard } from "../Question";

export function CashTaxStep() {
  const a = useSetupStore((s) => s.answers);
  const set = useSetupStore((s) => s.setAnswers);
  return (
    <QuestionCard title="Cash timing and tax">
      <div className="grid gap-5 sm:grid-cols-3">
        <Question q="How many days until customers pay you?" hint="0 for card or cash sales; 30–60 is common for invoices. Slower payment ties up cash.">
          <NumericField aria-label="Days to get paid" unit="days" min={0} max={365} value={a.dsoDays}
            onCommit={(dsoDays) => set((x) => ({ ...x, dsoDays }))} />
        </Question>
        <Question q="How many days do you take to pay suppliers?" hint="Applies to direct costs. Paying later keeps cash in the business longer.">
          <NumericField aria-label="Days to pay suppliers" unit="days" min={0} max={365} value={a.dpoDays}
            onCommit={(dpoDays) => set((x) => ({ ...x, dpoDays }))} />
        </Question>
        <Question q="What corporate tax rate applies?" hint="Charged only in profitable months.">
          <NumericField aria-label="Tax rate" unit="rate" min={0} max={100} value={a.taxPct}
            onCommit={(taxPct) => set((x) => ({ ...x, taxPct }))} />
        </Question>
      </div>
    </QuestionCard>
  );
}
