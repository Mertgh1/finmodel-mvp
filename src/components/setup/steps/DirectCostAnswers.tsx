"use client";

import { Plus, Trash2 } from "lucide-react";
import { NumericField } from "@/components/fields/NumericField";
import { DIRECT_INPUT, DIRECT_KIND_LABELS } from "@/components/studio/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { currencySymbol } from "@/lib/format";
import type { DirectCostAnswer, StreamAnswer } from "@/setup/answers";
import { newDirectCostAnswer } from "@/setup/defaults";
import { patchItem, useSetupStore } from "@/store/useSetupStore";
import { DirectCostKindSchema } from "@/types/model";
import { useT } from "@/i18n/locale";

/** The direct costs of one revenue driver: product cost, handling, commission, staff time, maintenance… */
export function DirectCostAnswers({ stream }: { stream: StreamAnswer }) {
  const t = useT();
  const currency = useSetupStore((s) => s.answers.currency);
  const set = useSetupStore((s) => s.setAnswers);
  const sym = currencySymbol(currency);
  const save = (directCosts: DirectCostAnswer[]) => set(patchItem("streams", stream.id, { directCosts }));
  const patch = (id: string, p: Partial<DirectCostAnswer>) => save(stream.directCosts.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const kinds = DirectCostKindSchema.options.filter((k) => stream.kind !== "monthly" || k === "percent_of_revenue" || k === "fixed_monthly");

  return (
    <div className="space-y-2">
      {stream.directCosts.map((c) => {
        const input = DIRECT_INPUT[c.kind];
        const percent = c.kind === "percent_of_revenue";
        return (
          <div key={c.id} className="grid items-end gap-2 rounded-xl border bg-background/60 p-2.5 sm:grid-cols-[1fr_9rem_8rem_6rem_auto]">
            <label className="space-y-1">
              <span className="block text-[11px] text-muted-foreground">{t("Direct cost")}</span>
              <Input value={c.name} onChange={(e) => patch(c.id, { name: e.target.value })} />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-muted-foreground">{t("How it behaves")}</span>
              <NativeSelect aria-label={`${c.name} type`} value={c.kind}
                onChange={(e) => {
                  const kind = DirectCostKindSchema.parse(e.target.value);
                  patch(c.id, { ...newDirectCostAnswer(kind), id: c.id, name: c.name });
                }}>
                {kinds.map((k) => <option key={k} value={k}>{t(DIRECT_KIND_LABELS[k])}</option>)}
              </NativeSelect>
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-muted-foreground">{t(input.label)}</span>
              <NumericField aria-label={`${c.name} ${input.label}`} min={0} unit={percent ? "rate" : "currency"}
                prefix={percent ? undefined : sym} value={c.value} onCommit={(value) => patch(c.id, { value })} />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-muted-foreground">{c.kind === "labor" ? t("Minutes / unit") : t("Raise / yr")}</span>
              {c.kind === "labor"
                ? <NumericField aria-label={`${c.name} minutes`} unit="count" min={0} value={c.minutes} onCommit={(minutes) => patch(c.id, { minutes })} />
                : <NumericField aria-label={`${c.name} raise`} unit="rate" min={-100} value={c.raisePct} onCommit={(raisePct) => patch(c.id, { raisePct })} />}
            </label>
            <Button variant="ghost" size="icon-sm" aria-label={`Remove ${c.name}`} onClick={() => save(stream.directCosts.filter((x) => x.id !== c.id))}>
              <Trash2 className="text-muted-foreground" />
            </Button>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-1.5">
        {kinds.map((k) => (
          <Button key={k} variant="outline" size="xs" onClick={() => save([...stream.directCosts, newDirectCostAnswer(k)])}>
            <Plus /> {t(DIRECT_KIND_LABELS[k])}
          </Button>
        ))}
      </div>
    </div>
  );
}
