import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ZodError, type z } from "zod";
import type { AuditLogEntry } from "@/engine/diffEngine";
import { aiProposalToDomain } from "./expand";
import { GENERATE_SYSTEM, generateUserMessage, NARRATE_SYSTEM, narrateUserMessage, REVIEW_SYSTEM, reviewUserMessage } from "./prompts";
import {
  AiProposalSchema, AiReviewSchema, NarrationSchema,
  type AiReview, type CopilotErrorBody, type ReviewInput, type CopilotErrorCode, type CopilotProposal, type StateSummary,
} from "./schemas";

export const COPILOT_MODEL = "claude-opus-5-5";

/** Only the part of the SDK client this module uses (lets tests pass a fake). */
export type CopilotClient = Pick<Anthropic, "beta">;

export class CopilotError extends Error {
  constructor(readonly code: CopilotErrorCode, readonly status: number, message: string) {
    super(message);
  }
}

async function parseStructured<S extends z.ZodType>(
  client: CopilotClient,
  opts: { system: string; user: string; schema: S; effort: "low" | "medium"; maxTokens: number },
): Promise<z.infer<S>> {
  const response = await client.beta.messages.parse({
    model: COPILOT_MODEL,
    max_tokens: opts.maxTokens,
    // Server-side fallback: if a safety classifier declines, the API retries on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: opts.effort, format: betaZodOutputFormat(opts.schema) },
    system: opts.system,
    messages: [{ role: "user", content: opts.user }],
  });
  if (response.stop_reason === "refusal") {
    throw new CopilotError("refused", 422, "Claude declined this request. Try rephrasing the scenario.");
  }
  if (response.stop_reason === "max_tokens" || response.parsed_output == null) {
    throw new CopilotError("invalid_model_output", 500, "Claude's response was incomplete. Please try again.");
  }
  return response.parsed_output as z.infer<S>;
}

/** Natural-language scenario → validated proposal with exact 36-month arrays. */
export async function generateDrivers(client: CopilotClient, prompt: string, model: StateSummary): Promise<CopilotProposal> {
  const ai = await parseStructured(client, {
    system: GENERATE_SYSTEM,
    user: generateUserMessage(prompt, model),
    schema: AiProposalSchema,
    effort: "medium",
    maxTokens: 16_000,
  });
  try {
    return aiProposalToDomain(ai, model);
  } catch (err) {
    if (err instanceof ZodError) {
      const issue = err.issues[0];
      throw new CopilotError("invalid_model_output", 500,
        `The proposal failed validation (${issue.path.join(".")}: ${issue.message}). Please try again or rephrase.`);
    }
    throw err;
  }
}

/** Audit entry → 1-2 sentence CFO note. */
export async function narrateChange(client: CopilotClient, entry: AuditLogEntry): Promise<string> {
  const { note } = await parseStructured(client, {
    system: NARRATE_SYSTEM,
    user: narrateUserMessage(entry),
    schema: NarrationSchema,
    effort: "low",
    maxTokens: 4_000,
  });
  return note.trim();
}

/** Model in words + results → business-specific blind spots the fixed checks can't know about. */
export async function reviewBlindSpots(client: CopilotClient, input: ReviewInput): Promise<AiReview> {
  const review = await parseStructured(client, {
    system: REVIEW_SYSTEM,
    user: reviewUserMessage(input),
    schema: AiReviewSchema,
    effort: "medium",
    maxTokens: 8_000,
  });
  return { blindSpots: review.blindSpots.slice(0, 6) };
}

/** Map any failure to a clean status + JSON body. Most specific SDK errors first. */
export function toErrorResponse(err: unknown): { status: number; body: CopilotErrorBody } {
  if (err instanceof CopilotError) return { status: err.status, body: { error: err.message, code: err.code } };
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return { status: 502, body: { error: "The Anthropic API rejected the configured API key.", code: "upstream_error" } };
  }
  if (err instanceof Anthropic.RateLimitError) {
    return { status: 429, body: { error: "The AI co-pilot is rate limited. Try again shortly.", code: "rate_limited" } };
  }
  if (err instanceof Anthropic.APIError) {
    return { status: 502, body: { error: `The AI service returned an error (${err.status ?? "network"}).`, code: "upstream_error" } };
  }
  if (err instanceof ZodError || err instanceof Anthropic.AnthropicError) {
    return { status: 500, body: { error: "Claude's response did not match the expected format.", code: "invalid_model_output" } };
  }
  return { status: 500, body: { error: "Unexpected error in the AI co-pilot.", code: "upstream_error" } };
}
