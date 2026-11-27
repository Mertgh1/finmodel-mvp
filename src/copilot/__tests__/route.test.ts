import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/copilot/route";
import { aiProposalToDomain } from "../expand";
import * as service from "../service";
import { b2bProposal, SUMMARY } from "./fixtures";

vi.mock("../service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../service")>()),
  generateDrivers: vi.fn(),
  narrateChange: vi.fn(),
  reviewBlindSpots: vi.fn(),
}));

const post = (body: unknown) =>
  POST(new Request("http://localhost/api/copilot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  }));

const generate = { mode: "generate_drivers", prompt: "Launch wholesale in Month 6", model: SUMMARY };
const entry = { id: "e1", timestamp: 0, actionLabel: "Set DSO to 45 days", changedMetrics: [], impacts: [] };

describe("POST /api/copilot", () => {
  const original = process.env.ANTHROPIC_API_KEY;
  beforeEach(() => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    vi.mocked(service.generateDrivers).mockReset();
    vi.mocked(service.narrateChange).mockReset();
  });
  afterEach(() => {
    if (original === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = original;
  });

  it("400s on malformed JSON and on schema violations", async () => {
    expect((await post("{nope")).status).toBe(400);
    const res = await post({ mode: "generate_drivers", prompt: "hi" });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "invalid_request" });
    expect((await post({ mode: "dance" })).status).toBe(400);
  });

  it("503s with a clear code when ANTHROPIC_API_KEY is missing", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const res = await post(generate);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: "missing_api_key" });
    expect(service.generateDrivers).not.toHaveBeenCalled();
  });

  it("returns the validated proposal for generate_drivers", async () => {
    const proposal = aiProposalToDomain(b2bProposal(), SUMMARY);
    vi.mocked(service.generateDrivers).mockResolvedValue(proposal);
    const res = await post(generate);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(proposal);
  });

  it("returns { note } for narrate_change", async () => {
    vi.mocked(service.narrateChange).mockResolvedValue("Cash moved into receivables.");
    const res = await post({ mode: "narrate_change", entry });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ note: "Cash moved into receivables." });
  });

  it("returns blind spots for review_model", async () => {
    vi.mocked(service.reviewBlindSpots).mockResolvedValue({ blindSpots: [{ title: "Deposits", detail: "d", question: "q?" }] });
    const res = await post({ mode: "review_model", review: { model: SUMMARY, rules: [], results: [], alreadyFlagged: [] } });
    expect(res.status).toBe(200);
    expect((await res.json()).blindSpots[0].title).toBe("Deposits");
  });

  it("maps service failures to clean JSON errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(service.generateDrivers).mockRejectedValue(new service.CopilotError("invalid_model_output", 500, "bad output"));
    const res = await post(generate);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "bad output", code: "invalid_model_output" });
  });
});
