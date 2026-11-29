"use client";

import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SETUP_STEPS, useSetupStore } from "@/store/useSetupStore";
import { AiDraftPanel } from "./AiDraftPanel";
import { BriefStep } from "./steps/BriefStep";
import { CashTaxStep } from "./steps/CashTaxStep";
import { CostsStep } from "./steps/CostsStep";
import { FundingStep } from "./steps/FundingStep";
import { PayrollStep } from "./steps/PayrollStep";
import { UnitsStep } from "./steps/UnitsStep";
import { RevenueStep } from "./steps/RevenueStep";
import { ReviewStep } from "./steps/ReviewStep";
import { useT } from "@/i18n/locale";

const STEP_INTRO = [
  "Start with a short brief. It frames everything the model and the review will ask.",
  "The parts of the business you want a separate P&L for.",
  "How each unit earns money: products or services, their growth rule and what each sale costs.",
  "What it costs to run each cost center, including rent escalations.",
  "The team: roles, salaries, raises and hiring plans.",
  "Assets you buy (with their depreciation) and any borrowing.",
  "When cash actually moves, tax, and the cash buffer you want to keep.",
  "Check the first look, then build the model.",
];

/** Guided setup: a brief, then a series of questions, then the model is generated from the answers. */
export function SetupPage() {
  const t = useT();
  const step = useSetupStore((s) => s.step);
  const setStep = useSetupStore((s) => s.setStep);
  const reset = useSetupStore((s) => s.reset);
  const last = SETUP_STEPS.length - 1;

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 p-4 md:grid-cols-[13rem_1fr] md:p-6">
      <nav aria-label="Setup steps" className="space-y-1 md:sticky md:top-4 md:self-start">
        {SETUP_STEPS.map((label, i) => (
          <button key={label} type="button" onClick={() => setStep(i)} aria-current={i === step ? "step" : undefined}
            className={cn("flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-sm",
              i === step ? "bg-card font-medium shadow-xs ring-1 ring-border" : "text-muted-foreground hover:bg-muted")}>
            <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs",
              i < step ? "bg-emerald-600 text-white" : i === step ? "bg-primary text-primary-foreground" : "bg-muted")}>
              {i < step ? <Check className="size-3.5" /> : i + 1}
            </span>
            {t(label)}
          </button>
        ))}
        <Button variant="ghost" size="xs" className="mt-2 text-muted-foreground" onClick={reset}>
          <RotateCcw /> {t("Start the questions over")}
        </Button>
      </nav>

      <div className="min-w-0 space-y-4">
        <header>
          <p className="text-xs text-muted-foreground">{t("Step {n} of {total}", { n: step + 1, total: SETUP_STEPS.length })}</p>
          <h2 className="text-xl font-semibold">{t(SETUP_STEPS[step])}</h2>
          <p className="text-sm text-muted-foreground">{t(STEP_INTRO[step])}</p>
        </header>

        {step === 0 && <><BriefStep /><AiDraftPanel /></>}
        {step === 1 && <UnitsStep />}
        {step === 2 && <RevenueStep />}
        {step === 3 && <CostsStep />}
        {step === 4 && <PayrollStep />}
        {step === 5 && <FundingStep />}
        {step === 6 && <CashTaxStep />}
        {step === 7 && <ReviewStep />}

        <div className="flex items-center justify-between border-t pt-4">
          <Button variant="outline" onClick={() => setStep(step - 1)} disabled={step === 0}><ArrowLeft className="rtl:rotate-180" /> {t("Back")}</Button>
          {step < last && <Button onClick={() => setStep(step + 1)}>{t("Next:")} {t(SETUP_STEPS[step + 1])} <ArrowRight className="rtl:rotate-180" /></Button>}
        </div>
      </div>
    </div>
  );
}
