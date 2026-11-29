"use client";

import { Plus } from "lucide-react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { TextField } from "@/components/fields/TextField";
import { PageShell, Surface } from "@/components/shell/PageShell";
import { AddButton, Field, ItemCard } from "@/components/studio/ItemCard";
import { METHOD_LABELS } from "@/components/studio/labels";
import { useCurrencySymbol } from "@/components/studio/useCurrencySymbol";
import { Segmented } from "@/components/ui/segmented";
import { endOfYear, sumByYear, total } from "@/engine/annualSummary";
import { formatCurrency } from "@/lib/format";
import { defaultUnitId, newAsset } from "@/store/factories";
import { useModelStore } from "@/store/useModelStore";
import { DepreciationMethodSchema, type Asset } from "@/types/model";
import { UnitSelect } from "./pickers";

function AssetCard({ asset }: { asset: Asset }) {
  const update = useModelStore((s) => s.updateItem);
  const remove = useModelStore((s) => s.removeItem);
  const duplicate = useModelStore((s) => s.duplicateItem);
  const line = useModelStore((s) => s.calculated.schedules.capex.byItem.find((l) => l.id === asset.id));
  const currency = useModelStore((s) => s.state.config.currency);
  const symbol = useCurrencySymbol();
  const patch = (p: Partial<Asset>, label?: string) => update("assets", asset.id, p, label);
  const db = asset.method === "declining_balance";
  const dep = line ? sumByYear(line.depreciation) : [];
  const nbv = line ? endOfYear(line.netBookValue) : [];
  return (
    <ItemCard name={asset.name} enabled={asset.enabled} onToggle={(enabled) => patch({ enabled })} onRename={(name) => patch({ name })}
      onRemove={() => remove("assets", asset.id)} onDuplicate={() => duplicate("assets", asset.id)}>
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label="Business unit"><UnitSelect label={`${asset.name} unit`} value={asset.unitId} onChange={(unitId) => patch({ unitId })} /></Field>
        <Field label="Category"><TextField aria-label={`${asset.name} category`} value={asset.category} onCommit={(category) => patch({ category })} /></Field>
        <Field label="Bought in"><MonthSelect aria-label={`${asset.name} purchase month`} value={asset.purchaseMonth}
          onChange={(purchaseMonth) => patch({ purchaseMonth }, `Moved ${asset.name} purchase to M${purchaseMonth + 1}`)} /></Field>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label="Cost"><NumericField aria-label={`${asset.name} cost`} unit="currency" prefix={symbol} min={0} value={asset.cost}
          onCommit={(cost) => patch({ cost }, `Set ${asset.name} cost to ${formatCurrency(cost, currency)}`)} /></Field>
        <Field label="Useful life (months)"><NumericField aria-label={`${asset.name} life`} unit="months" min={1} max={600} integer value={asset.usefulLifeMonths}
          onCommit={(usefulLifeMonths) => patch({ usefulLifeMonths })} /></Field>
        <Field label="Salvage value"><NumericField aria-label={`${asset.name} salvage`} unit="currency" prefix={symbol} min={0} value={asset.salvageValue}
          onCommit={(salvageValue) => patch({ salvageValue })} /></Field>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Depreciation rule">
          <Segmented label={`${asset.name} method`} value={asset.method} onChange={(method) => patch({ method }, `Changed ${asset.name} to ${METHOD_LABELS[method]}`)}
            options={DepreciationMethodSchema.options.map((m) => ({ value: m, label: METHOD_LABELS[m] }))} />
        </Field>
        {db && (
          <Field label="Rate per year" className="w-32">
            <NumericField aria-label={`${asset.name} declining rate`} unit="rate" min={0} max={100} value={asset.decliningRatePct}
              onCommit={(decliningRatePct) => patch({ decliningRatePct })} />
          </Field>
        )}
        <p className="flex-1 text-[11px] text-muted-foreground">
          {db ? "Book value × rate each year, switching to straight-line when that is faster, so it reaches salvage on time."
            : "Equal amounts every month down to the salvage value."} Starts the month after purchase.
        </p>
      </div>
      {line && (
        <div className="overflow-x-auto rounded-xl bg-muted/60 p-2">
          <table className="w-full text-xs tabular-nums">
            <thead><tr className="text-muted-foreground"><th className="text-left font-normal">Year</th>
              {dep.map((_, y) => <th key={y} className="text-right font-normal">Y{y + 1}</th>)}</tr></thead>
            <tbody>
              <tr><td>Depreciation</td>{dep.map((v, y) => <td key={y} className="text-right">{formatCurrency(v, currency)}</td>)}</tr>
              <tr><td>Book value</td>{nbv.map((v, y) => <td key={y} className="text-right">{formatCurrency(v, currency)}</td>)}</tr>
            </tbody>
          </table>
        </div>
      )}
    </ItemCard>
  );
}

export function AssetsPage() {
  const state = useModelStore((s) => s.state);
  const capex = useModelStore((s) => s.calculated.schedules.capex);
  const addItem = useModelStore((s) => s.addItem);
  const cur = state.config.currency;
  return (
    <PageShell intro="Your asset register: everything you buy to use for more than a year. Give each asset its cost, purchase month, life and depreciation rule; purchases flow to the cash flow, depreciation to the income statement and book value to the balance sheet.">
      <Surface title="Register totals">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Total label="Assets" value={String(state.assets.length)} />
          <Total label="Purchases over the plan" value={formatCurrency(total(capex.additions), cur)} />
          <Total label="Depreciation over the plan" value={formatCurrency(total(capex.depreciation), cur)} />
          <Total label="Net book value at the end" value={formatCurrency(capex.netPPE.at(-1) ?? 0, cur)} />
        </div>
      </Surface>
      <div className="grid gap-4 xl:grid-cols-2">{state.assets.map((a) => <AssetCard key={a.id} asset={a} />)}</div>
      <AddButton onClick={() => addItem("assets", newAsset(defaultUnitId(state)))}><Plus /> Add an asset</AddButton>
    </PageShell>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/60 p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}
