import { buildDirectCashFlow, CASH_LINES } from "../cashDirect";
import { negate } from "../series";
import type { CalculatedModel } from "../types";
import type { RowBuilder, StatementRow } from "./table";

/** Cash in / cash out by category (direct method); outflows negative. */
export function directCashRows(calc: CalculatedModel, r: RowBuilder): StatementRow[] {
  const plan = buildDirectCashFlow(calc);
  const line = (sign: 1 | -1) => CASH_LINES.filter((l) => l.sign === sign)
    .map((l) => r.flow(`dcf.${l.id}`, l.label, sign === 1 ? plan.lines[l.id] : negate(plan.lines[l.id]), { indent: 1 }));
  return [
    r.section("dcf.section.in", "Cash In"),
    ...line(1),
    r.flow("dcf.cashIn", "Total cash in", plan.cashIn, { style: "subtotal" }),
    r.section("dcf.section.out", "Cash Out"),
    ...line(-1),
    r.flow("dcf.cashOut", "Total cash out", negate(plan.cashOut), { style: "subtotal" }),
    r.flow("dcf.net", "Net cash flow", plan.net, { style: "total" }),
    r.opening("dcf.opening", "Opening cash", plan.opening),
    r.balance("dcf.closing", "Closing cash", plan.closing, { style: "total" }),
  ];
}
