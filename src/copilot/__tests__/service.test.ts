import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { calculateModel } from "@/engine/calculateModel";
import { computeModelDiff } from "@/engine/diffEngine";
import { COPILOT_MODEL, CopilotError, generateDrivers, narrateChange, reviewBlindSpots, toErrorResponse, type CopilotClient } from "../service";
import { b2bProposal, SUMMARY } from "./fixtures";

/** Fake SDK client whose beta.messages.parse resolves to the given response. */
function fakeClient(response: Record<string, unknown>) {
  const parse = vi.fn().mockResolvedValue(response);
  return { client: { beta: { messages: { parse } } } as unknown as CopilotClient, parse };
}

const narratable = () => {
  const next = structuredClone(DEFAULT_MODEL_STATE);
  next.config.dsoDays = 45;
  return computeModelDiff(DEFAULT_MODEL_STATE, next, calculateModel(DEFAULT_MODEL_STATE), calculateModel(next), "Set DSO to 45 days")!;
};

describe("generateDrivers", () => {
  it("sends a structured-output request and returns a validated proposal", async () => {
    const { client, parse } = fakeClient({ stop_reason: "end_turn", parsed_output: b2bProposal() });
    const proposal = await generateDrivers(client, "Launch wholesale in Month 6", SUMMARY);

    const params = parse.mock.calls[0][0];
    expect(params.model).toBe(COPILOT_MODEL);
    expect(params.output_config.format).toBeDefined();
    expect(params.fallbacks).toBe("default");
    expect(params.betas).toContain("server-side-fallback-2026-07-01");
    expect(params.messages[0].content).toContain("Launch wholesale in Month 6");
    expect(params.messages[0].content).toContain("cost-store-rent"); // model summary included

    expect(proposal.revenueDrivers[0].amount.startValue).toBe(40_000);
    expect(proposal.filledGaps[0]).toMatch(/declining-balance life/);
  });

  it("maps a refusal to 422 and an incomplete reply to 500", async () => {
    await expect(generateDrivers(fakeClient({ stop_reason: "refusal", parsed_output: null }).client, "x x x", SUMMARY))
      .rejects.toMatchObject({ code: "refused", status: 422 });
    await expect(generateDrivers(fakeClient({ stop_reason: "max_tokens", parsed_output: null }).client, "x x x", SUMMARY))
      .rejects.toMatchObject({ code: "invalid_model_output", status: 500 });
  });

  it("returns 500 when Claude's numbers fail domain validation", async () => {
    const bad = b2bProposal();
    bad.debtItems.push({ targetId: null, name: "Loan", principal: 1e5, annualInterestRate: 0.08, startMonth: 99, termMonths: 12 });
    const err = await generateDrivers(fakeClient({ stop_reason: "end_turn", parsed_output: bad }).client, "x x x", SUMMARY)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CopilotError);
    expect(err).toMatchObject({ status: 500, code: "invalid_model_output" });
    expect((err as Error).message).toMatch(/startMonth/);
  });
});

describe("narrateChange", () => {
  it("passes the audit deltas and returns the trimmed note", async () => {
    const { client, parse } = fakeClient({ stop_reason: "end_turn", parsed_output: { note: "  Cash fell as AR grew.  " } });
    const entry = narratable();
    expect(await narrateChange(client, entry)).toBe("Cash fell as AR grew.");
    const params = parse.mock.calls[0][0];
    expect(params.output_config.effort).toBe("low");
    expect(params.messages[0].content).toContain("Set DSO to 45 days");
    expect(params.messages[0].content).toContain(entry.impacts[0].formatted);
  });
});

describe("toErrorResponse", () => {
  const headers = new Headers();
  it.each([
    [new Anthropic.RateLimitError(429, {}, "slow down", headers), 429, "rate_limited"],
    [new Anthropic.AuthenticationError(401, {}, "bad key", headers), 502, "upstream_error"],
    [new Anthropic.InternalServerError(500, {}, "boom", headers), 502, "upstream_error"],
    [new CopilotError("refused", 422, "no"), 422, "refused"],
    [new Error("weird"), 500, "upstream_error"],
  ])("%s → %i", (err, status, code) => {
    expect(toErrorResponse(err)).toMatchObject({ status, body: { code } });
  });
});

describe("reviewBlindSpots", () => {
  it("sends the model in words and caps the answer at six blind spots", async () => {
    const spots = Array.from({ length: 8 }, (_, i) => ({ title: `Gap ${i}`, detail: "d", question: "q?" }));
    const { client, parse } = fakeClient({ stop_reason: "end_turn", parsed_output: { blindSpots: spots } });
    const out = await reviewBlindSpots(client, {
      model: SUMMARY, rules: ["Online · units: 900 · +5%/mo"], results: ["Lowest cash $44k"], alreadyFlagged: ["No people costs"],
    });
    expect(out.blindSpots).toHaveLength(6);
    const msg = parse.mock.calls[0][0].messages[0].content as string;
    expect(msg).toContain("Online · units: 900 · +5%/mo");
    expect(msg).toContain("<already_flagged>\n- No people costs");
  });
});
