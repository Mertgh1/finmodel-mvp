"use client";

import { AlertTriangle, Hammer } from "lucide-react";
import { useMemo } from "react";
import { COST_CATEGORY_LABELS, COST_INPUT, METHOD_LABELS, OFFERING_LABELS, REVENUE_TYPE_LABELS, revenueFields } from "@/components/studio/labels";
import { Button } from "@/components/ui/button";
import { sumByYear } from "@/engine/annualSummary";
import { calculateModel } from "@/engine/calculateModel";
import { computeKpis } from "@/engine/kpis";
import { currencySymbol, formatCurrency, formatMonthLabel } from "@/lib/format";
import { describeRule } from "@/lib/ruleText";
import { formatUnitValue } from "@/lib/units";
import { SetupAnswersSchema } from "@/setup/answers";
import { buildModelFromAnswers } from "@/setup/buildModel";
import { useModelStore } from "@/store/useModelStore";
import { useSetupStore } from "@/store/useSetupStore";
import { useUiStore } from "@/store/useUiStore";
import { QuestionCard } from "../Question";
import { useT } from "@/i18n/locale";

export function ReviewStep() {
  const t = useT();
  const answers = useSetupStore((s) => s.answers);
  const loadModel = useModelStore((s) => s.loadModel);
  const setPage = useUiStore((s) => s.setPage);

  const check = SetupAnswersSchema.safeParse(answers);
  const preview = useMemo(() => {
    if (!check.success) return null;
    const model = buildModelFromAnswers(check.data);
    const calc = calculateModel(model);
    return { model, calc, kpis: computeKpis(calc), revenue: sumByYear(calc.incomeStatement.totalRevenue), ebitda: sumByYear(calc.incomeStatement.ebitda) };
  }, [check.success, check.data]);

  if (!check.success || !preview) {
    return (
      <QuestionCard title={<span className="flex items-center gap-2 text-amber-700"><AlertTriangle className="size-4" /> {t("A few answers need attention")}</span>}>
        <ul className="list-disc space-y-1 ps-5 text-sm">
          {check.error?.issues.map((i, n) => <li key={n}>{i.path.join(" › ")}: {i.message}</li>)}
        </ul>
      </QuestionCard>
    );
  }

  const { model, calc, kpis, revenue, ebitda } = preview;
  const cur = model.config.currency;
  const sym = currencySymbol(cur);
  const build = () => {
    if (loadModel(model, `Built model from guided setup${model.business.name ? `: ${model.business.name}` : ""}`)) setPage("dashboard");
  };

  return (
    <div className="space-y-4">
      <QuestionCard title={t("First look")}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead><tr className="text-xs text-muted-foreground"><th className="text-start font-normal" />
              {revenue.map((_, y) => <th key={y} className="px-2 text-end font-normal">Year {y + 1}</th>)}</tr></thead>
            <tbody>
              <tr><td>Revenue</td>{revenue.map((v, y) => <td key={y} className="px-2 text-end">{formatCurrency(v, cur)}</td>)}</tr>
              <tr><td>EBITDA</td>{ebitda.map((v, y) => <td key={y} className={`px-2 text-end ${v < 0 ? "text-red-600" : ""}`}>{formatCurrency(v, cur)}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p className={`text-sm ${kpis.minCash < 0 ? "text-red-600" : "text-muted-foreground"}`}>
          Lowest cash: {formatCurrency(kpis.minCash, cur)} in {formatMonthLabel(calc.months[kpis.minCashMonth])}
          {kpis.minCash < 0 && " (the plan runs out of cash; add funding or adjust costs before relying on it)."}
        </p>
      </QuestionCard>

      <QuestionCard title={t("The rules your model will start with")}>
        <ul className="space-y-2 text-sm">
          {model.revenueDrivers.map((d) => (
            <li key={d.id}>
              <span className="font-medium">{d.name}</span> <span className="text-xs text-muted-foreground">· {OFFERING_LABELS[d.offering]} · {REVENUE_TYPE_LABELS[d.type]} · {d.directCosts.length} direct cost{d.directCosts.length === 1 ? "" : "s"}</span>
              {revenueFields(d.type, d.offering).map((f) => (
                <p key={f.field} className="ps-3 text-xs text-muted-foreground">{f.label}: {describeRule(d[f.field], (v) => formatUnitValue(v, f.unit, sym))}</p>
              ))}
            </li>
          ))}
          {model.costDrivers.map((c) => (
            <li key={c.id} className="text-xs">
              <span className="font-medium">{c.name}</span> <span className="text-muted-foreground">· {COST_CATEGORY_LABELS[c.category]} · {describeRule(c.rule, (v) => formatUnitValue(v, COST_INPUT[c.type].unit, sym))}</span>
            </li>
          ))}
          {model.payroll.map((p) => <li key={p.id} className="text-xs"><span className="font-medium">{p.title}</span> · {describeRule(p.headcount, (v) => `${v} people`)} · {formatCurrency(p.monthlySalary, cur)}/month</li>)}
          {model.assets.map((c) => <li key={c.id} className="text-xs"><span className="font-medium">{c.name}</span> · {formatCurrency(c.cost, cur)} in M{c.purchaseMonth + 1}, {c.usefulLifeMonths}-month life, {METHOD_LABELS[c.method].toLowerCase()}</li>)}
          {model.debtItems.map((d) => <li key={d.id} className="text-xs"><span className="font-medium">{d.name}</span> · {formatCurrency(d.principal, cur)} at {(d.annualInterestRate * 100).toFixed(1)}%, {d.termMonths} months</li>)}
        </ul>
      </QuestionCard>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
        <p className="flex-1 text-sm">
          {t("Building replaces the current model (you can undo it). Every answer becomes a rule you can refine, month by month, on the input pages.")}
        </p>
        <Button onClick={build}><Hammer /> {t("Build my model")}</Button>
      </div>
    </div>
  );
}
