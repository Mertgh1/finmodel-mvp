import { negate } from "../series";
import type { CalculatedModel } from "../types";
import type { RowBuilder, StatementRow } from "./table";

export function scheduleRows(calc: CalculatedModel, r: RowBuilder): StatementRow[] {
  const { capex, debt } = calc.schedules;
  const rows: StatementRow[] = [r.section("sch.section.capexAdditions", "CapEx Additions")];

  for (const c of capex.byItem) {
    rows.push(r.flow(`sch.capex.${c.id}.additions`, c.name, c.additions, { indent: 1, muted: !c.enabled }));
  }
  rows.push(r.flow("sch.capex.additions", "Total CapEx", capex.additions, { style: "subtotal" }));

  rows.push(r.section("sch.section.depreciation", "Depreciation"));
  for (const c of capex.byItem) {
    rows.push(r.flow(`sch.capex.${c.id}.depreciation`, c.name, c.depreciation, { indent: 1, muted: !c.enabled }));
  }
  rows.push(r.flow("sch.capex.depreciation", "Total Depreciation", capex.depreciation, { style: "subtotal" }));

  rows.push(r.section("sch.section.ppe", "PP&E Roll-forward"));
  rows.push(r.balance("sch.capex.grossPPE", "Gross PP&E", capex.grossPPE, { indent: 1 }));
  rows.push(r.balance("sch.capex.accumulatedDepreciation", "Accumulated Depreciation", negate(capex.accumulatedDepreciation), { indent: 1 }));
  rows.push(r.balance("sch.capex.netPPE", "Net PP&E", capex.netPPE, { style: "subtotal" }));

  for (const d of debt.byItem) {
    const k = `sch.debt.${d.id}`;
    const o = { indent: 1 as const, muted: !d.enabled };
    rows.push(r.section(`${k}.section`, `Debt: ${d.name}`));
    rows.push(r.opening(`${k}.beginningBalance`, "Beginning Balance", d.beginningBalance, o));
    rows.push(r.flow(`${k}.drawdowns`, "+ Drawdowns", d.drawdowns, o));
    rows.push(r.flow(`${k}.repayments`, "− Principal Repayments", negate(d.repayments), o));
    rows.push(r.balance(`${k}.endingBalance`, "Ending Balance", d.endingBalance, { ...o, style: "subtotal" }));
    rows.push(r.flow(`${k}.interest`, "Interest Expense", d.interest, o));
  }

  rows.push(r.section("sch.section.debtTotal", "Total Debt"));
  rows.push(r.balance("sch.debt.endingBalance", "Total Debt Outstanding", debt.endingBalance, { style: "subtotal" }));
  rows.push(r.flow("sch.debt.interest", "Total Interest Expense", debt.interest, { style: "subtotal" }));
  return rows;
}
