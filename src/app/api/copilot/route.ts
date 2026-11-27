import Anthropic from "@anthropic-ai/sdk";
import { CopilotRequestSchema, type CopilotErrorBody } from "@/copilot/schemas";
import { generateDrivers, narrateChange, reviewBlindSpots, toErrorResponse } from "@/copilot/service";

/**
 * POST /api/copilot
 *   { mode: "generate_drivers", prompt, model }  → CopilotProposal (exact 36-month arrays)
 *   { mode: "narrate_change", entry }            → { note }
 *   { mode: "review_model", review }              → { blindSpots: [{ title, detail, question }] }
 * Errors: 400 invalid request · 503 no API key · 422 refusal · 429 rate limit · 500/502 failures.
 */

// Node.js runtime is the default (and the only one allowed with cacheComponents).
export const maxDuration = 120;

const error = (status: number, body: CopilotErrorBody) => Response.json(body, { status });

export async function POST(request: Request): Promise<Response> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return error(400, { error: "Request body must be JSON.", code: "invalid_request" });
  }

  const parsed = CopilotRequestSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return error(400, { error: `Invalid request: ${issue.path.join(".") || "body"} ${issue.message}`, code: "invalid_request" });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return error(503, {
      error: "AI co-pilot is not configured: set ANTHROPIC_API_KEY on the server.",
      code: "missing_api_key",
    });
  }

  const client = new Anthropic({ apiKey });
  try {
    const body = parsed.data;
    if (body.mode === "generate_drivers") {
      return Response.json(await generateDrivers(client, body.prompt, body.model));
    }
    if (body.mode === "review_model") {
      return Response.json(await reviewBlindSpots(client, body.review));
    }
    return Response.json({ note: await narrateChange(client, body.entry) });
  } catch (err) {
    const { status, body } = toErrorResponse(err);
    if (status >= 500) console.error("[copilot]", err);
    return error(status, body);
  }
}
