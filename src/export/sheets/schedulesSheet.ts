import { GRID, monthCol, SHEETS } from "../cellRegistry";
import { byId, subtitle, type ExportContext } from "../context";
import { blank, formula, line, rowTotal, section, subheader, sumOf, type Row, type SheetPlan } from "../layout";
import { assumptionKey } from "./assumptionsSheet";

const S = SHEETS.schedules;

export const scheduleKey = {
  capex: (id: string, field: "additions" | "depreciation") => `s.capex.${id}.${field}`,
  debt: (id: string, field: "beginning" | "drawdowns" | "repayments" | "ending" | "interest") => `s.debt.${id}.${field}`,
  totalAdditions: "s.capex.additions",
  totalDepreciation: "s.capex.depreciation",
  grossPPE: "s.capex.grossPPE",
  accumulatedDepreciation: "s.capex.accumulated",
  netPPE: "s.capex.netPPE",
  totalBeginningDebt: "s.debt.beginning",
  totalDrawdowns: "s.debt.drawdowns",
  totalRepayments: "s.debt.repayments",
  totalEndingDebt: "s.debt.ending",
  totalInterest: "s.debt.interest",
};

/**
 * Formulas compare against the row-4 month number (C$4 = 1 … AL$4 = 36), so changing a
 * purchase/draw month on Assumptions moves the whole schedule.
 */
export function schedulesSheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const capexCalc = calc.schedules.capex;
  const debtCalc = calc.schedules.debt;
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const A = (key: string) => reg.scalar(key, S);
  const monthNo = (m: number) => `${monthCol(m)}$${GRID.monthNumberRow}`;

  const rows: Row[] = [section("CAPEX & DEPRECIATION")];
  for (const item of ctx.capex) {
    const c = byId(capexCalc.byItem, item.id);
    const amt = A(assumptionKey.capex(item.id, "amount"));
    const pm = A(assumptionKey.capex(item.id, "month"));
    const life = A(assumptionKey.capex(item.id, "life"));
    rows.push(
      subheader(item.name),
      line({
        key: scheduleKey.capex(item.id, "additions"), label: "CapEx Additions", indent: 1, fmt: "currency",
        basis: rowTotal(c.additions),
        month: (m) => formula(`IF(${monthNo(m)}=${pm},${amt},0)`, c.additions[m]),
      }),
      line({
        key: scheduleKey.capex(item.id, "depreciation"), label: "Monthly Depreciation (straight-line)", indent: 1, fmt: "currency",
        basis: rowTotal(c.depreciation),
        month: (m) => formula(`IF(AND(${monthNo(m)}>${pm},${monthNo(m)}<=${pm}+${life}),${amt}/${life},0)`, c.depreciation[m]),
      }),
    );
  }
  const itemRefs = (field: "additions" | "depreciation", m: number) =>
    ctx.capex.map((i) => ref(scheduleKey.capex(i.id, field), m));
  const rollForward = (key: string, flowKey: string, values: number[]) => (m: number) =>
    formula(m === 0 ? ref(flowKey, 0) : `${ref(key, m - 1)}+${ref(flowKey, m)}`, values[m]);

  rows.push(
    blank(),
    line({ key: scheduleKey.totalAdditions, label: "Total CapEx Additions", fmt: "currency", emphasis: "subtotal",
      basis: rowTotal(capexCalc.additions), month: (m) => sumOf(itemRefs("additions", m), capexCalc.additions[m]) }),
    line({ key: scheduleKey.totalDepreciation, label: "Total Depreciation", fmt: "currency", emphasis: "subtotal",
      basis: rowTotal(capexCalc.depreciation), month: (m) => sumOf(itemRefs("depreciation", m), capexCalc.depreciation[m]) }),
    line({ key: scheduleKey.grossPPE, label: "Gross PP&E", fmt: "currency",
      month: rollForward(scheduleKey.grossPPE, scheduleKey.totalAdditions, capexCalc.grossPPE) }),
    line({ key: scheduleKey.accumulatedDepreciation, label: "Accumulated Depreciation", fmt: "currency",
      month: rollForward(scheduleKey.accumulatedDepreciation, scheduleKey.totalDepreciation, capexCalc.accumulatedDepreciation) }),
    line({ key: scheduleKey.netPPE, label: "Net PP&E", fmt: "currency", emphasis: "major",
      month: (m) => formula(`${ref(scheduleKey.grossPPE, m)}-${ref(scheduleKey.accumulatedDepreciation, m)}`, capexCalc.netPPE[m]) }),
    blank(),
    section("DEBT SCHEDULE"),
  );

  for (const item of ctx.debt) {
    const d = byId(debtCalc.byItem, item.id);
    const k = (f: Parameters<typeof scheduleKey.debt>[1]) => scheduleKey.debt(item.id, f);
    const principal = A(assumptionKey.debt(item.id, "principal"));
    const rate = A(assumptionKey.debt(item.id, "rate"));
    const start = A(assumptionKey.debt(item.id, "start"));
    const term = A(assumptionKey.debt(item.id, "term"));
    rows.push(
      subheader(item.name),
      line({ key: k("beginning"), label: "Beginning Debt", indent: 1, fmt: "currency",
        month: (m) => formula(m === 0 ? "0" : ref(k("ending"), m - 1), d.beginningBalance[m]) }),
      line({ key: k("drawdowns"), label: "Drawdowns", indent: 1, fmt: "currency", basis: rowTotal(d.drawdowns),
        month: (m) => formula(`IF(${monthNo(m)}=${start},${principal},0)`, d.drawdowns[m]) }),
      line({ key: k("repayments"), label: "Principal Repayments", indent: 1, fmt: "currency", basis: rowTotal(d.repayments),
        month: (m) => formula(`IF(AND(${monthNo(m)}>${start},${monthNo(m)}<=${start}+${term}),${principal}/${term},0)`, d.repayments[m]) }),
      line({ key: k("ending"), label: "Ending Debt", indent: 1, fmt: "currency", emphasis: "subtotal",
        month: (m) => formula(`${ref(k("beginning"), m)}+${ref(k("drawdowns"), m)}-${ref(k("repayments"), m)}`, d.endingBalance[m]) }),
      line({ key: k("interest"), label: "Interest Expense (on beginning balance)", indent: 1, fmt: "currency", basis: rowTotal(d.interest),
        month: (m) => formula(`${ref(k("beginning"), m)}*${rate}/12`, d.interest[m]) }),
    );
  }

  const debtTotal = (key: string, label: string, field: Parameters<typeof scheduleKey.debt>[1], values: number[], flow: boolean, major = false) =>
    line({
      key, label, fmt: "currency", emphasis: major ? "major" : "subtotal",
      basis: flow ? rowTotal(values) : undefined,
      month: (m) => sumOf(ctx.debt.map((i) => ref(scheduleKey.debt(i.id, field), m)), values[m]),
    });

  rows.push(
    blank(),
    debtTotal(scheduleKey.totalBeginningDebt, "Total Beginning Debt", "beginning", debtCalc.beginningBalance, false),
    debtTotal(scheduleKey.totalDrawdowns, "Total Drawdowns", "drawdowns", debtCalc.drawdowns, true),
    debtTotal(scheduleKey.totalRepayments, "Total Principal Repayments", "repayments", debtCalc.repayments, true),
    debtTotal(scheduleKey.totalEndingDebt, "Total Ending Debt", "ending", debtCalc.endingBalance, false, true),
    debtTotal(scheduleKey.totalInterest, "Total Interest Expense", "interest", debtCalc.interest, true),
  );

  return {
    name: S,
    title: "CapEx & Debt Schedules",
    subtitle: subtitle(ctx.state),
    layout: "monthly",
    headers: ["Total / Basis"],
    rows,
  };
}
