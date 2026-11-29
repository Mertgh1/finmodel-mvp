"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { ProposalPreview } from "@/components/copilot/ProposalPreview";
import { Button } from "@/components/ui/button";
import type { CopilotProposal } from "@/copilot/schemas";
import { requestProposal } from "@/lib/copilotClient";
import { cn } from "@/lib/utils";
import { useCopilotStore } from "@/store/useCopilotStore";
import { useModelStore } from "@/store/useModelStore";
import { useT } from "@/i18n/locale";

const EXAMPLES = [
  "Add a subscription tier starting Month 3",
  "Model a new store opening in Month 9",
  "Launch a B2B wholesale channel in Month 6 at $40k/month growing 7% MoM, with an $8k/month warehouse lease from Month 5 and $60k shelving CapEx in Month 4",
];

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "preview"; proposal: CopilotProposal }
  | { kind: "error"; message: string }
  | { kind: "applied"; message: string };

/** Natural-language scenario → AI proposal → Preview & Confirm → one undoable model change. */
export function CopilotBar() {
  const t = useT();
  const [prompt, setPrompt] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const abortRef = useRef<AbortController | null>(null);
  const applyCopilotChanges = useModelStore((s) => s.applyCopilotChanges);
  const aiAvailable = useCopilotStore((s) => s.aiAvailable);
  const setAvailable = useCopilotStore((s) => s.setAvailable);
  const loading = status.kind === "loading";

  const generate = async (text: string) => {
    const scenario = text.trim();
    if (scenario.length < 3 || loading) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus({ kind: "loading" });
    const res = await requestProposal(scenario, useModelStore.getState().state, controller.signal);
    if (controller.signal.aborted) return;
    if (res.ok) {
      setAvailable(true);
      setStatus({ kind: "preview", proposal: res.data });
    } else {
      if (res.code === "missing_api_key") setAvailable(false);
      setStatus({ kind: "error", message: res.error });
    }
  };

  const apply = (proposal: CopilotProposal) => {
    if (applyCopilotChanges(proposal)) {
      setPrompt("");
      setStatus({ kind: "applied", message: t("Applied to the model. Use Undo to revert.") });
    } else {
      setStatus({ kind: "error", message: useModelStore.getState().lastError ?? t("The proposal made no change to the model.") });
    }
  };

  return (
    <div className="space-y-2 rounded-2xl border bg-card px-5 py-4 shadow-sm">
      <div className="flex items-center gap-1.5">
        <Sparkles className="size-4 text-violet-500" />
        <h2 className="text-sm font-semibold">{t("AI Co-Pilot")}</h2>
        <span className="text-[11px] text-muted-foreground">{t("Describe a scenario; review before it touches the model")}</span>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void generate(prompt);
        }}
      >
        <textarea
          aria-label="Describe a business scenario"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void generate(prompt);
            }
          }}
          rows={2}
          maxLength={2000}
          placeholder={t("e.g. Hire two engineers at $12k/month each from Month 4 and raise a $250k loan at 9% in Month 3")}
          className="min-h-14 flex-1 resize-none rounded-md border border-input bg-background px-2.5 py-1.5 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <Button type="submit" size="sm" className="self-stretch" disabled={loading || prompt.trim().length < 3}>
          {loading ? <Loader2 className="animate-spin" /> : <Sparkles />}
          {loading ? t("Thinking…") : t("Generate")}
        </Button>
      </form>
      <div className="flex flex-wrap gap-1.5">
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            disabled={loading}
            onClick={() => {
              setPrompt(t(ex));
              void generate(t(ex));
            }}
            className="max-w-full truncate rounded-full border bg-muted/50 px-2.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
            title={t(ex)}
          >
            {t(ex)}
          </button>
        ))}
      </div>

      {aiAvailable === false && status.kind !== "error" && (
        <p className="text-xs text-muted-foreground">{t("AI is not configured on this server (set ANTHROPIC_API_KEY in .env.local).")}</p>
      )}
      {(status.kind === "error" || status.kind === "applied") && (
        <p className={cn("text-xs", status.kind === "error" ? "text-red-600" : "text-emerald-700")} role="status">
          {status.message}
        </p>
      )}
      {status.kind === "preview" && (
        <div className="max-h-[45vh] overflow-y-auto">
          <ProposalPreview
            proposal={status.proposal}
            onApply={() => apply(status.proposal)}
            onDiscard={() => setStatus({ kind: "idle" })}
          />
        </div>
      )}
    </div>
  );
}
