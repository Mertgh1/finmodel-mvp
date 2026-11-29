"use client";

import { Plus } from "lucide-react";
import type * as React from "react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { PageShell, Surface } from "@/components/shell/PageShell";
import { AddButton, Field, ItemCard } from "@/components/studio/ItemCard";
import { useCurrencySymbol } from "@/components/studio/useCurrencySymbol";
import { Segmented } from "@/components/ui/segmented";
import { newDebtItem } from "@/store/factories";
import { useModelStore } from "@/store/useModelStore";
import type { DebtItem } from "@/types/model";

function Setting({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b py-3 last:border-0">
      <div className="min-w-48 flex-1">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="w-44">{children}</div>
    </div>
  );
}

function LoanCard({ item }: { item: DebtItem }) {
  const update = useModelStore((s) => s.updateItem);
  const remove = useModelStore((s) => s.removeItem);
  const duplicate = useModelStore((s) => s.duplicateItem);
  const symbol = useCurrencySymbol();
  const patch = (p: Partial<DebtItem>) => update("debtItems", item.id, p);
  return (
    <ItemCard name={item.name} enabled={item.enabled} onToggle={(enabled) => patch({ enabled })} onRename={(name) => patch({ name })}
      onRemove={() => remove("debtItems", item.id)} onDuplicate={() => duplicate("debtItems", item.id)}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Field label="Amount"><NumericField aria-label="Principal" unit="currency" prefix={symbol} min={0} value={item.principal}
          onCommit={(principal) => patch({ principal })} /></Field>
        <Field label="Interest / year"><NumericField aria-label="Annual interest rate" unit="percent" min={0} max={100} value={item.annualInterestRate}
          onCommit={(annualInterestRate) => patch({ annualInterestRate })} /></Field>
        <Field label="Received in"><MonthSelect aria-label="Start month" value={item.startMonth} onChange={(startMonth) => patch({ startMonth })} /></Field>
        <Field label="Repaid over"><NumericField aria-label="Term (months)" unit="months" integer min={1} value={item.termMonths}
          onCommit={(termMonths) => patch({ termMonths })} /></Field>
      </div>
    </ItemCard>
  );
}

/** Funding (opening cash, loans) and the settings that shape cash timing, tax and unit allocation. */
export function FinancingPage() {
  const config = useModelStore((s) => s.state.config);
  const loans = useModelStore((s) => s.state.debtItems);
  const updateConfig = useModelStore((s) => s.updateConfig);
  const addItem = useModelStore((s) => s.addItem);
  const symbol = useCurrencySymbol();
  return (
    <PageShell intro="How the business is funded and the settings that turn profit into cash: when customers pay, when you pay suppliers, tax, and the minimum cash you want to keep.">
      <div className="grid gap-5 lg:grid-cols-2">
        <Surface title="Funding & cash">
          <Setting label="Opening cash" hint="Owner's capital in the bank on day one.">
            <NumericField aria-label="Initial cash" unit="currency" prefix={symbol} value={config.initialCash}
              onCommit={(initialCash) => updateConfig({ initialCash })} />
          </Setting>
          <Setting label="Minimum cash buffer" hint="The cash monitor warns about months forecast below this.">
            <NumericField aria-label="Minimum cash buffer" unit="currency" prefix={symbol} min={0} value={config.minCashBuffer}
              onCommit={(minCashBuffer) => updateConfig({ minCashBuffer })} />
          </Setting>
          <Setting label="Customer payment days" hint="0 for card / cash sales; 30–60 for invoices.">
            <NumericField aria-label="Days sales outstanding" unit="days" min={0} value={config.dsoDays} onCommit={(dsoDays) => updateConfig({ dsoDays })} />
          </Setting>
          <Setting label="Supplier payment days" hint="Applies to purchases (direct costs), not salaries.">
            <NumericField aria-label="Days payables outstanding" unit="days" min={0} value={config.dpoDays} onCommit={(dpoDays) => updateConfig({ dpoDays })} />
          </Setting>
        </Surface>
        <Surface title="Tax & business units">
          <Setting label="Corporate tax rate" hint="Charged only in months with a profit before tax.">
            <NumericField aria-label="Corporate tax rate" unit="percent" min={0} max={100} value={config.corporateTaxRate}
              onCommit={(corporateTaxRate) => updateConfig({ corporateTaxRate })} />
          </Setting>
          <Setting label="Central costs in unit P&Ls" hint="Spread central costs over units by their share of revenue, or keep them central.">
            <Segmented label="Central cost allocation" value={config.allocation} onChange={(allocation) => updateConfig({ allocation })}
              options={[{ value: "revenue_share", label: "By revenue" }, { value: "none", label: "Keep central" }]} />
          </Setting>
        </Surface>
      </div>
      <Surface title="Loans" sub="Received in full in their month, repaid in equal instalments; interest on the balance at the start of each month.">
        <div className="grid gap-3 lg:grid-cols-2">{loans.map((l) => <LoanCard key={l.id} item={l} />)}</div>
        <div className="mt-3"><AddButton onClick={() => addItem("debtItems", newDebtItem())}><Plus /> Add a loan</AddButton></div>
      </Surface>
    </PageShell>
  );
}
