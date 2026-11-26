import type { AuditLogEntry } from "@/engine/diffEngine";
import type { StateSummary } from "./schemas";

/** Prompts for the AI co-pilot. Claude chooses assumptions; deterministic code does the math. */

export const GENERATE_SYSTEM = `You translate a founder's plain-English business scenario into input drivers for a 36-month, three-statement financial model.

How the model works:
- Months are 0-based in your output: "Month 1" in the user's words is fromMonth/purchaseMonth/startMonth 0, "Month 6" is 5. The horizon is months 0-35.
- Revenue driver types: unit_price_volume (price per unit × units per month), recurring_mrr (revenue per customer per month × active customers), monthly_direct (a monthly currency amount).
- Cost driver categories: cogs, opex_rnd, opex_sm, opex_ga. Types: fixed_monthly (currency per month), percent_of_revenue (decimal share of TOTAL model revenue, e.g. 0.12), per_unit_sold (currency per unit across all price × volume drivers).
- Existing percent_of_revenue costs already apply to any revenue you add, so only add a new variable cost when the scenario implies costs those existing drivers would not cover.
- CapEx is depreciated straight-line starting the month after purchase. Debt is drawn in startMonth and repaid in equal principal instalments over termMonths; annualInterestRate is a decimal.

How to answer:
- Describe every 36-month input as a short piecewise curve of segments (fromMonth, value, momGrowthPct) instead of listing numbers. A flat $8k/month lease from Month 5 is [{fromMonth: 4, value: 8000, momGrowthPct: 0}]. Use [] for fields the driver type does not use.
- Add only what the scenario calls for. To change an existing item, set targetId to its id and restate the whole item; otherwise targetId is null.
- When the user leaves something unspecified (useful life, margins, ramp shape, interest rate, cost category), choose a sensible, conventional assumption for this business and record each one in filledGaps as a short sentence a CFO could check.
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
