"use client";

import { Plus, Trash2 } from "lucide-react";
import type * as React from "react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { currencySymbol } from "@/lib/format";
import { newCapexAnswer, newLoanAnswer } from "@/setup/answers";
import { patchItem, useSetupStore } from "@/store/useSetupStore";
import { QuestionCard, useSetupMonths } from "../Question";

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="space-y-1">
      <span className="block text-[11px] text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export function FundingStep() {
  const a = useSetupStore((s) => s.answers);
  const set = useSetupStore((s) => s.setAnswers);
  const months = useSetupMonths();
  const sym = currencySymbol(a.currency);

  return (
    <div className="space-y-4">
      <QuestionCard title="What will you need to buy up front? (CapEx)">
        <p className="text-xs text-muted-foreground">Equipment, fit-out, vehicles, machines: paid in cash when bought, then depreciated over their useful life.</p>
        {a.capex.map((c) => (
          <div key={c.id} className="grid items-end gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_9rem_9rem_7rem_auto]">
            <Cell label="Item"><Input value={c.name} onChange={(e) => set(patchItem("capex", c.id, { name: e.target.value }))} /></Cell>
            <Cell label="Cost"><NumericField aria-label={`${c.name} cost`} unit="currency" prefix={sym} min={0} value={c.amount}
              onCommit={(amount) => set(patchItem("capex", c.id, { amount }))} /></Cell>
            <Cell label="Bought in"><MonthSelect aria-label={`${c.name} month`} months={months} value={c.month}
              onChange={(month) => set(patchItem("capex", c.id, { month }))} /></Cell>
            <Cell label="Lasts (years)"><NumericField aria-label={`${c.name} life`} unit="count" min={0.25} max={50} value={c.lifeYears}
              onCommit={(lifeYears) => set(patchItem("capex", c.id, { lifeYears }))} /></Cell>
            <Button variant="ghost" size="icon-sm" aria-label={`Remove ${c.name}`}
              onClick={() => set((x) => ({ ...x, capex: x.capex.filter((i) => i.id !== c.id) }))}><Trash2 className="text-muted-foreground" /></Button>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => set((x) => ({ ...x, capex: [...x.capex, newCapexAnswer()] }))}>
          <Plus /> Add an investment
        </Button>
      </QuestionCard>

      <QuestionCard title="Will you borrow money?">
        <p className="text-xs text-muted-foreground">Loans are drawn in their start month and repaid in equal instalments over the term; interest is on the balance owed.</p>
        {a.loans.map((l) => (
          <div key={l.id} className="grid items-end gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_9rem_6rem_9rem_7rem_auto]">
            <Cell label="Loan"><Input value={l.name} onChange={(e) => set(patchItem("loans", l.id, { name: e.target.value }))} /></Cell>
            <Cell label="Amount"><NumericField aria-label={`${l.name} amount`} unit="currency" prefix={sym} min={0} value={l.amount}
              onCommit={(amount) => set(patchItem("loans", l.id, { amount }))} /></Cell>
            <Cell label="Rate / year"><NumericField aria-label={`${l.name} rate`} unit="rate" min={0} max={100} value={l.ratePct}
              onCommit={(ratePct) => set(patchItem("loans", l.id, { ratePct }))} /></Cell>
            <Cell label="Drawn in"><MonthSelect aria-label={`${l.name} month`} months={months} value={l.month}
              onChange={(month) => set(patchItem("loans", l.id, { month }))} /></Cell>
            <Cell label="Term (years)"><NumericField aria-label={`${l.name} term`} unit="count" min={0.25} max={30} value={l.termYears}
              onCommit={(termYears) => set(patchItem("loans", l.id, { termYears }))} /></Cell>
            <Button variant="ghost" size="icon-sm" aria-label={`Remove ${l.name}`}
              onClick={() => set((x) => ({ ...x, loans: x.loans.filter((i) => i.id !== l.id) }))}><Trash2 className="text-muted-foreground" /></Button>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => set((x) => ({ ...x, loans: [...x.loans, newLoanAnswer()] }))}>
          <Plus /> Add a loan
        </Button>
      </QuestionCard>
    </div>
  );
}
