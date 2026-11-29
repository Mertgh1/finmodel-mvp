"use client";

import { Plus, Trash2 } from "lucide-react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { NumericField } from "@/components/fields/NumericField";
import { COST_CATEGORY_LABELS } from "@/components/studio/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { currencySymbol } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CostAnswer } from "@/setup/answers";
import { patchItem, useSetupStore } from "@/store/useSetupStore";
import { CostCategorySchema } from "@/types/model";
import { QuestionCard, useSetupMonths } from "../Question";
import { UnitPicker } from "../UnitPicker";
import { useT } from "@/i18n/locale";

let added = 0;

function CostRow({ cost }: { cost: CostAnswer }) {
  const t = useT();
  const currency = useSetupStore((s) => s.answers.currency);
  const set = useSetupStore((s) => s.setAnswers);
  const months = useSetupMonths();
  const patch = (p: Partial<CostAnswer>) => set(patchItem("costs", cost.id, p));
  return (
    <div className={cn("grid items-end gap-2 rounded-lg border p-3 sm:grid-cols-[auto_1fr_8rem_9rem_7rem_8rem_9rem_auto]", !cost.include && "opacity-50")}>
      <label className="flex h-8 items-center gap-1.5 text-xs">
        <input type="checkbox" checked={cost.include} onChange={(e) => patch({ include: e.target.checked })} aria-label={`Include ${cost.name}`} />
      </label>
      <label className="space-y-1">
        <span className="block text-[11px] text-muted-foreground">{t("Cost")}</span>
        <Input value={cost.name} onChange={(e) => patch({ name: e.target.value })} />
      </label>
      <label className="space-y-1">
        <span className="block text-[11px] text-muted-foreground">{cost.kind === "percent" ? "% of revenue" : "Per month"}</span>
        <NumericField aria-label={`${cost.name} amount`} min={0} unit={cost.kind === "percent" ? "rate" : "currency"}
          prefix={cost.kind === "percent" ? undefined : currencySymbol(currency)} value={cost.amount}
          onCommit={(amount) => patch({ amount })} />
      </label>
      <label className="space-y-1">
        <span className="block text-[11px] text-muted-foreground">{t("Starts")}</span>
        <MonthSelect aria-label={`${cost.name} start`} months={months} value={cost.startMonth} onChange={(startMonth) => patch({ startMonth })} />
      </label>
      <label className="space-y-1">
        <span className="block text-[11px] text-muted-foreground">{t("Raise / year")}</span>
        <NumericField aria-label={`${cost.name} yearly raise`} unit="rate" min={-100} value={cost.raisePct}
          onCommit={(raisePct) => patch({ raisePct })} />
      </label>
      <label className="space-y-1">
        <span className="block text-[11px] text-muted-foreground">{t("Type")}</span>
        <NativeSelect aria-label={`${cost.name} category`} value={cost.category}
          onChange={(e) => patch({ category: CostCategorySchema.parse(e.target.value) })}>
          {CostCategorySchema.options.filter((c) => c !== "cogs").map((c) => <option key={c} value={c}>{t(COST_CATEGORY_LABELS[c])}</option>)}
        </NativeSelect>
      </label>
      <label className="space-y-1">
        <span className="block text-[11px] text-muted-foreground">{t("Cost center")}</span>
        <UnitPicker label={`${cost.name} cost center`} value={cost.unitId} onChange={(unitId) => patch({ unitId })} />
      </label>
      <Button variant="ghost" size="icon-sm" aria-label={`Remove ${cost.name}`}
        onClick={() => set((a) => ({ ...a, costs: a.costs.filter((c) => c.id !== cost.id) }))}>
        <Trash2 className="text-muted-foreground" />
      </Button>
    </div>
  );
}

export function CostsStep() {
  const t = useT();
  const costs = useSetupStore((s) => s.answers.costs);
  const set = useSetupStore((s) => s.setAnswers);
  const add = (kind: CostAnswer["kind"]) => set((a) => ({
    ...a,
    costs: [...a.costs, {
      id: `cost-new-${Date.now().toString(36)}-${added++}`, include: true, unitId: a.units[0]?.id ?? "bu-central", name: kind === "percent" ? "Sales commission" : "New cost",
      category: kind === "percent" ? "opex_sm" : "opex_ga", kind, amount: kind === "percent" ? 5 : 1_000, startMonth: 0, raisePct: 0,
    }],
  }));
  return (
    <div className="space-y-4">
      <QuestionCard title={t("What does it cost to run the business each month?")}>
        <p className="text-xs text-muted-foreground">
          Untick anything that doesn&apos;t apply. &ldquo;Raise / year&rdquo; models rent escalations and salary increases,
          applied once a year from the cost&apos;s start. Direct costs of each sale were covered with the revenue drivers; salaries come next.
        </p>
        <div className="space-y-2">{costs.map((c) => <CostRow key={c.id} cost={c} />)}</div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => add("fixed")}><Plus /> {t("Add a monthly cost")}</Button>
          <Button variant="outline" size="sm" onClick={() => add("percent")}><Plus /> {t("Add a cost that is a % of revenue")}</Button>
        </div>
      </QuestionCard>
    </div>
  );
}
