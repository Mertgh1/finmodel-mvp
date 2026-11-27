import type { AuditLogEntry } from "@/engine/diffEngine";
import type { StateSummary } from "./schemas";

/** Prompts for the AI co-pilot. Claude chooses assumptions; deterministic code does the math. */

export const GENERATE_SYSTEM = `You translate a founder's plain-English business description or scenario into the input rules of a month-by-month, three-statement financial model.

How the model works:
- Months are 0-based in your output: "Month 1" in the user's words is month 0, "Month 6" is 5. The horizon (horizonYears × 12 months) is given in the current model; stay inside it.
- Revenue stream types: unit_price_volume (price per unit × units per month), recurring_mrr (revenue per customer per month × active customers), monthly_direct (a monthly currency amount).
- Cost categories: cogs, opex_rnd, opex_sm, opex_ga. Types: fixed_monthly (currency per month), percent_of_revenue (decimal share, e.g. 0.12), per_unit_sold (currency per unit). A percent or per-unit cost follows the revenue streams named in linkedTo, or all revenue when linkedTo is [].
- CapEx is depreciated straight-line from the month after purchase. Debt is drawn in startMonth and repaid in equal principal instalments over termMonths; annualInterestRate is a decimal.

How to answer:
- Describe every input as a growth rule made of segments (fromMonth, value, growthPct, basis), never as a list of monthly numbers. Examples: a $8k/month lease from Month 5 rising 4% a year is [{fromMonth: 4, value: 8000, growthPct: 4, basis: "annual_step"}]; sales of 200 units growing 6% a month for a year and then 2% is [{fromMonth: 0, value: 200, growthPct: 6, basis: "monthly"}, {fromMonth: 12, value: null, growthPct: 2, basis: "monthly"}]. Use [] for fields the stream type does not use.
- Tie variable costs to the streams that drive them with linkedTo (by id for existing streams, by exact name for streams you add). Existing costs linked to all revenue already apply to any stream you add, so avoid double counting.
- Add only what the description calls for. To change an existing item, set targetId to its id and restate the whole item; otherwise targetId is null.
- When something is unspecified (useful life, margins, growth shape, raises, interest, category), choose a sensible, conventional assumption for this business and record each one in filledGaps as a short sentence a CFO could check.
- followUpQuestions: the few questions whose answers would most improve the model (empty if none).
- summary: one or two plain sentences describing the proposed changes.`;

export function generateUserMessage(prompt: string, model: StateSummary): string {
  return [
    "<current_model>",
    JSON.stringify(model, null, 2),
    "</current_model>",
    "",
    "<scenario>",
    prompt,
    "</scenario>",
  ].join("\n");
}

export const NARRATE_SYSTEM = `You are a CFO explaining to a founder why a change to their 36-month financial model moved the statements the way it did.

Model mechanics you can rely on: accounts receivable = revenue × DSO / 30 and accounts payable = COGS × DPO / 30, so revenue and cost changes shift cash timing through working capital; CapEx hits cash in the purchase month and reaches the income statement only through straight-line depreciation starting the following month; interest accrues on the beginning-of-month debt balance; taxes apply only in months with positive pre-tax income; cash flows into the balance sheet each month.

Write one or two crisp sentences in plain English. Explain the cause-and-effect linking the deltas (for example why ending cash moved more or less than net income). Quote only figures that appear in the change you are given; do not calculate new numbers. No preamble, no markdown.`;

export function narrateUserMessage(entry: AuditLogEntry): string {
  const lines = entry.impacts.map((i) => `- ${i.formatted}`);
  return [
    `Change: ${entry.actionLabel}`,
    "Impact on annual totals (Y1-Y3; Ending Cash is the year-end balance):",
    ...(lines.length ? lines : ["- No change to Revenue, EBITDA, Net Income, CapEx or Ending Cash."]),
    entry.filledGaps?.length ? `Assumptions behind the change: ${entry.filledGaps.join(" ")}` : "",
  ].filter(Boolean).join("\n");
}

export const REVIEW_SYSTEM = `You are an experienced CFO and investor reviewing a founder's month-by-month financial model before it is shown to a bank or investors.

You receive the business brief, every input rule in plain English, the headline results, and the blind spots automated checks have already raised. Find what a careful reviewer would still challenge for THIS business: missing cost lines typical of the industry, revenue mechanics that ignore churn, capacity or ramp-up, timing that ignores how cash really moves (deposits, inventory, seasonality, payment terms), regulatory or licensing costs, key-person risk, or growth that the costs could not support.

Rules:
- Do not repeat anything already flagged.
- Be specific to the brief; skip generic advice.
- Do not calculate new figures; refer only to numbers you were given.
- Plain English, no markdown.`;

export function reviewUserMessage(input: { model: unknown; rules: string[]; results: string[]; alreadyFlagged: string[] }): string {
  return [
    "<business_and_settings>", JSON.stringify(input.model, null, 2), "</business_and_settings>",
    "<input_rules>", ...input.rules.map((r) => `- ${r}`), "</input_rules>",
    "<results>", ...input.results.map((r) => `- ${r}`), "</results>",
    "<already_flagged>", ...(input.alreadyFlagged.length ? input.alreadyFlagged.map((r) => `- ${r}`) : ["- (none)"]), "</already_flagged>",
  ].join("\n");
}
