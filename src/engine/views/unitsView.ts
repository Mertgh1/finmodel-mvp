import { negate } from "../series";
import type { CalculatedModel } from "../types";
import { buildUnitPnl } from "../unitPnl";
import type { RowBuilder, StatementRow } from "./table";

/** P&L by business unit (cost center), ending in each unit's EBITDA. */
export function unitRows(calc: CalculatedModel, r: RowBuilder): StatementRow[] {
  const allocate = calc.inputs.config.allocation === "revenue_share";
  return buildUnitPnl(calc).flatMap((u) => {
    const k = `bu.${u.id}`;
    const rows = [
      r.section(`${k}.section`, u.central ? `${u.name} (central)` : u.name),
      r.flow(`${k}.revenue`, "Revenue", u.revenue, { indent: 1 }),
      r.flow(`${k}.directCosts`, "Direct costs", negate(u.directCosts), { indent: 1 }),
      r.flow(`${k}.grossProfit`, "Gross profit", u.grossProfit, { style: "subtotal" }),
      r.flow(`${k}.generalCosts`, "General costs", negate(u.generalCosts), { indent: 1 }),
      r.flow(`${k}.payroll`, "Payroll", negate(u.payroll), { indent: 1 }),
      r.flow(`${k}.contribution`, "Contribution", u.contribution, { style: "subtotal" }),
    ];
    if (!u.central && allocate) rows.push(r.flow(`${k}.allocated`, "Share of central costs", negate(u.allocatedCentral), { indent: 1 }));
    if (u.central && allocate) rows.push(r.flow(`${k}.allocatedOut`, "Allocated to units", u.ebitda.map((e, m) => e - u.contribution[m]), { indent: 1 }));
    rows.push(r.flow(`${k}.ebitda`, "EBITDA", u.ebitda, { style: "total" }));
    return rows;
  });
}
