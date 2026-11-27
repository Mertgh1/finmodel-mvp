import { summarizeState } from "@/copilot/summary";
import {
  AiReviewSchema,
  CopilotProposalSchema,
  NarrationSchema,
  type CopilotErrorCode,
  type AiReview,
  type CopilotProposal,
  type ReviewInput,
} from "@/copilot/schemas";
import type { AuditLogEntry } from "@/engine/diffEngine";
import type { ModelState } from "@/types/model";

/** Browser-side calls to POST /api/copilot. Never throws: failures come back as values. */

export type CopilotResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: CopilotErrorCode; error: string };

async function post<T>(body: unknown, parse: (json: unknown) => T, signal?: AbortSignal): Promise<CopilotResult<T>> {
  let res: Response;
  try {
    res = await fetch("/api/copilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    return { ok: false, status: 0, code: "upstream_error", error: "Could not reach the co-pilot service." };
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (json ?? {}) as { error?: string; code?: CopilotErrorCode };
    return { ok: false, status: res.status, code: err.code ?? "upstream_error", error: err.error ?? `Request failed (${res.status}).` };
  }
  try {
    return { ok: true, data: parse(json) };
  } catch {
    return { ok: false, status: 500, code: "invalid_model_output", error: "The co-pilot returned an unexpected response." };
  }
}

export function requestProposal(prompt: string, state: ModelState, signal?: AbortSignal) {
  return post<CopilotProposal>(
    { mode: "generate_drivers", prompt, model: summarizeState(state) },
    (json) => CopilotProposalSchema.parse(json),
    signal,
  );
}

export function requestNarration(entry: AuditLogEntry, signal?: AbortSignal) {
  return post<string>({ mode: "narrate_change", entry }, (json) => NarrationSchema.parse(json).note, signal);
}

export function requestReview(review: ReviewInput, signal?: AbortSignal) {
  return post<AiReview>({ mode: "review_model", review }, (json) => AiReviewSchema.parse(json), signal);
}
