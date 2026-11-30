"use client";

import { Check, HelpCircle, Lightbulb, Sparkles, X } from "lucide-react";
import type * as React from "react";
import { COST_CATEGORY_LABELS, COST_INPUT, COST_TYPE_LABELS, DIRECT_INPUT, METHOD_LABELS, REVENUE_TYPE_LABELS, revenueFields } from "@/components/studio/labels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CopilotProposal } from "@/copilot/schemas";
import { currencySymbol, formatCurrency, formatMonthLabel, formatPercent } from "@/lib/format";
import { describeRule } from "@/lib/ruleText";
import type { Rule } from "@/types/model";
import { formatUnitValue, type InputUnit } from "@/lib/units";
import { useModelStore } from "@/store/useModelStore";
import { useT } from "@/i18n/locale";

/** "Monthly revenue: From M6: $40,000 · +7%/mo": the proposed rule in plain English. */
function RuleLine({ label, rule, unit }: { label: string; rule: Rule; unit: InputUnit }) {
  const symbol = currencySymbol(useModelStore((s) => s.state.config.currency));
  return (
    <p className="text-xs text-muted-foreground">
      {label}: <span className="text-foreground">{describeRule(rule, (v) => formatUnitValue(v, unit, symbol))}</span>
    </p>
  );
}

function Item({ name, isNew, meta, children }: { name: string; isNew: boolean; meta: string; children?: React.ReactNode }) {
  const t = useT();
  return (
    <div className="rounded-md border bg-card px-2.5 py-2">
      <div className="flex items-center gap-2">
        <p className="flex-1 truncate text-sm font-medium">{name}</p>
        <Badge variant={isNew ? "success" : "outline"}>{isNew ? t("New") : t("Updates existing")}</Badge>
      </div>
      <p className="mb-0.5 text-[11px] text-muted-foreground">{meta}</p>
      {children}
    </div>
  );
}

interface ProposalPreviewProps {
  proposal: CopilotProposal;
  /** Month labels for the model being drafted (defaults to the current model's). */
  months?: string[];
  applyLabel?: string;
  onApply: () => void;
  onDiscard: () => void;
}

/** Preview & Confirm: nothing touches the model until the user clicks Apply. */
export function ProposalPreview({ proposal, onApply, onDiscard, months: givenMonths, applyLabel }: ProposalPreviewProps) {
  const t = useT();
  const state = useModelStore((s) => s.state);
  const modelMonths = useModelStore((s) => s.calculated.months);
  const months = givenMonths ?? modelMonths;
  const cur = state.config.currency;
  const exists = (list: { id: string }[], id: string) => list.some((i) => i.id === id);
  const allUnits = [...state.businessUnits, ...proposal.businessUnits];
  const unitName = (id: string) => allUnits.find((u) => u.id === id)?.name ?? "—";
  const month = (m: number) => `M${m + 1} (${formatMonthLabel(months[m])})`;

  return (
    <div className="space-y-3 rounded-lg border border-violet-200 bg-violet-50/50 p-3 dark:border-violet-900 dark:bg-violet-950/20">
      <div className="flex gap-2">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-violet-500" />
        <div>
          <p className="text-sm font-semibold">{t("Proposed changes")}</p>
          <p className="text-sm">{proposal.summary}</p>
        </div>
      </div>

      <div className="space-y-2">
        {proposal.revenueDrivers.map((d) => (
          <Item key={d.id} name={d.name} isNew={!exists(state.revenueDrivers, d.id)}
            meta={`Revenue · ${d.offering} · ${REVENUE_TYPE_LABELS[d.type]} · ${d.deployments.map((x) => unitName(x.unitId)).join(", ")}`}>
            {revenueFields(d.type, d.offering).map((f) => <RuleLine key={f.field} label={f.label} rule={d[f.field]} unit={f.unit} />)}
            {d.directCosts.map((c) => <RuleLine key={c.id} label={`Direct cost · ${c.name}`} rule={c.rule} unit={DIRECT_INPUT[c.kind].unit} />)}
          </Item>
        ))}
        {proposal.costDrivers.map((d) => (
          <Item key={d.id} name={d.name} isNew={!exists(state.costDrivers, d.id)}
            meta={`Cost · ${unitName(d.unitId)} · ${COST_CATEGORY_LABELS[d.category]} · ${COST_TYPE_LABELS[d.type]}`}>
            <RuleLine label={COST_INPUT[d.type].label} rule={d.rule} unit={COST_INPUT[d.type].unit} />
          </Item>
        ))}
        {proposal.businessUnits.filter((u) => !exists(state.businessUnits, u.id)).map((u) => (
          <Item key={u.id} name={u.name} isNew meta="Business unit" />
        ))}
        {proposal.payroll.map((p) => (
          <Item key={p.id} name={p.title} isNew={!exists(state.payroll, p.id)}
            meta={`Role · ${unitName(p.unitId)} · ${formatCurrency(p.monthlySalary, cur)}/month`}>
            <RuleLine label="Headcount" rule={p.headcount} unit="count" />
          </Item>
        ))}
        {proposal.assets.map((c) => (
          <Item key={c.id} name={c.name} isNew={!exists(state.assets, c.id)}
            meta={`Asset · ${formatCurrency(c.cost, cur)} in ${month(c.purchaseMonth)} · ${c.usefulLifeMonths}-month life · ${METHOD_LABELS[c.method]}`} />
        ))}
        {proposal.debtItems.map((d) => (
          <Item key={d.id} name={d.name} isNew={!exists(state.debtItems, d.id)}
            meta={`Debt · ${formatCurrency(d.principal, cur)} at ${formatPercent(d.annualInterestRate)} · drawn ${month(d.startMonth)} · ${d.termMonths}-month term`} />
        ))}
      </div>

      {proposal.filledGaps.length > 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 dark:border-amber-900 dark:bg-amber-950/30">
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
            <Lightbulb className="size-3.5" /> {t("Assumptions Filled by AI")}
          </p>
          <ul className="list-disc space-y-0.5 ps-5 text-xs text-amber-950 dark:text-amber-100">
            {proposal.filledGaps.map((g, i) => <li key={i}>{g}</li>)}
          </ul>
        </div>
      )}

      {proposal.followUpQuestions.length > 0 && (
        <div className="rounded-md border border-sky-200 bg-sky-50 p-2.5 dark:border-sky-900 dark:bg-sky-950/30">
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-sky-900 dark:text-sky-200">
            <HelpCircle className="size-3.5" /> {t("Questions to think about")}
          </p>
          <ul className="list-disc space-y-0.5 ps-5 text-xs text-sky-950 dark:text-sky-100">
            {proposal.followUpQuestions.map((q, i) => <li key={i}>{q}</li>)}
          </ul>
        </div>
      )}

      <div className="flex items-center gap-2">
        <Button size="sm" onClick={onApply}><Check /> {applyLabel ?? t("Apply to model")}</Button>
        <Button size="sm" variant="ghost" onClick={onDiscard}><X /> {t("Discard")}</Button>
        <span className="ms-auto text-[11px] text-muted-foreground">{t("Applied as one change · Undo reverts it")}</span>
      </div>
    </div>
  );
}
