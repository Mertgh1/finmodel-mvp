"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { ProposalPreview } from "@/components/copilot/ProposalPreview";
import { Button } from "@/components/ui/button";
import type { CopilotProposal } from "@/copilot/schemas";
import { requestProposal } from "@/lib/copilotClient";
import { SetupAnswersSchema } from "@/setup/answers";
import { emptyModelFromAnswers } from "@/setup/buildModel";
import { mergeProposal } from "@/store/proposal";
import { useCopilotStore } from "@/store/useCopilotStore";
import { useModelStore } from "@/store/useModelStore";
import { useSetupStore } from "@/store/useSetupStore";
import { useUiStore } from "@/store/useUiStore";
import { useSetupMonths } from "./Question";
import { useT } from "@/i18n/locale";

type Status = { kind: "idle" } | { kind: "loading" } | { kind: "preview"; proposal: CopilotProposal } | { kind: "error"; message: string };

/**
 * Optional AI path: Claude reads the brief and drafts streams, costs and investments (as rules),
 * listing every assumption it filled in and questions worth answering. Nothing is built until
 * the user approves; the questionnaire remains the main path and works without AI.
 */
export function AiDraftPanel() {
  const t = useT();
  const answers = useSetupStore((s) => s.answers);
  const aiAvailable = useCopilotStore((s) => s.aiAvailable);
  const setAvailable = useCopilotStore((s) => s.setAvailable);
  const loadModel = useModelStore((s) => s.loadModel);
  const setPage = useUiStore((s) => s.setPage);
  const months = useSetupMonths();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const ready = answers.description.trim().length >= 20;

  const draft = async () => {
    const parsed = SetupAnswersSchema.safeParse(answers);
    if (!parsed.success) return setStatus({ kind: "error", message: t("Check the business settings first.") });
    setStatus({ kind: "loading" });
    const base = emptyModelFromAnswers(parsed.data);
    const prompt = `Draft the initial model for this business from its brief: revenue streams with growth rules, `
      + `direct costs tied to their streams, team, rent and other operating costs with yearly raises where usual, `
      + `and any up-front investment or loans the brief implies.\n\nBrief: ${answers.description}`;
    const res = await requestProposal(prompt, base);
    if (res.ok) {
      setAvailable(true);
      setStatus({ kind: "preview", proposal: res.data });
    } else {
      if (res.code === "missing_api_key") setAvailable(false);
      setStatus({ kind: "error", message: res.error });
    }
  };

  const build = (proposal: CopilotProposal) => {
    const parsed = SetupAnswersSchema.safeParse(answers);
    if (!parsed.success) return;
    const model = mergeProposal(emptyModelFromAnswers(parsed.data), proposal);
    if (loadModel(model, `Built model from AI draft${answers.businessName ? `: ${answers.businessName}` : ""}`, proposal.filledGaps)) {
      setPage("dashboard");
    }
  };

  return (
    <section className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/40 p-4 dark:border-violet-900 dark:bg-violet-950/20">
      <div className="flex flex-wrap items-center gap-2">
        <Sparkles className="size-4 text-violet-500" />
        <h3 className="flex-1 text-sm font-semibold">{t("Shortcut: let AI draft the model from your brief")}</h3>
        <Button size="sm" variant="outline" onClick={draft} disabled={!ready || status.kind === "loading" || aiAvailable === false}>
          {status.kind === "loading" ? <Loader2 className="animate-spin" /> : <Sparkles />}
          {status.kind === "loading" ? t("Drafting…") : t("Draft with AI")}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {aiAvailable === false
          ? "AI is not configured on this server (set ANTHROPIC_API_KEY). Use the questions below instead; they cover everything."
          : ready
            ? t("Claude proposes revenue streams, costs and investments as editable rules, lists every assumption it made, and asks follow-up questions. You review before anything is built.")
            : t("Write at least a sentence or two describing the business above to enable the AI draft. Or simply continue with the questions.")}
      </p>
      {status.kind === "error" && <p className="text-xs text-red-600" role="status">{status.message}</p>}
      {status.kind === "preview" && (
        <ProposalPreview proposal={status.proposal} months={months} applyLabel={t("Build model from this draft")}
          onApply={() => build(status.proposal)} onDiscard={() => setStatus({ kind: "idle" })} />
      )}
    </section>
  );
}
