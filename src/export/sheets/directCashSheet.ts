import { buildDirectCashFlow, CASH_LINES } from "@/engine/cashDirect";
import type { CashLine } from "@/types/model";
import { FIRST_MONTH_COL, lastMonthCol, SHEETS } from "../cellRegistry";
import { subtitle, type ExportContext } from "../context";
import { blank, formula, line, roundCents, rowTotal, section, sumOf, type Row, type SheetPlan } from "../layout";
import { assetKey } from "./assetsSheet";
import { cashFlowKey } from "./cashFlowSheet";
import { costKey } from "./costsSheet";
import { debtKey } from "./debtSheet";
import { CONFIG_KEYS, configRef } from "./inputsSheet";
import { incomeKey } from "./incomeStatementSheet";

const S = SHEETS.directCash;

export const directKey = {
  line: (id: CashLine) => `dcf.${id}`,
  cashIn: "dcf.in",
  cashOut: "dcf.out",
  net: "dcf.net",
  opening: "dcf.opening",
  closing: "dcf.closing",
  check: "dcf.check",
};

/** Where cash came from and went each month; reconciles to the indirect Cash_Flow. */
export function directCashSheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const plan = buildDirectCashFlow(calc);
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const K = directKey;

  const source: Record<CashLine, (m: number) => string> = {
    receipts: (m) => `${ref(incomeKey.totalRevenue, m)}+${ref(cashFlowKey.changeAR, m)}`,
    otherInflows: () => "0",
    loanDrawdowns: (m) => ref(debtKey.total("drawdowns"), m),
    directCosts: (m) => `${ref(costKey.purchases, m)}-${ref(cashFlowKey.changeAP, m)}`,
    payroll: (m) => ref(costKey.totalPayroll, m),
    operatingExpenses: (m) =>
      `${ref(incomeKey.cogs, m)}+${ref(incomeKey.totalOpex, m)}-${ref(costKey.purchases, m)}-${ref(costKey.totalPayroll, m)}`,
    interest: (m) => ref(incomeKey.interest, m),
    tax: (m) => ref(incomeKey.taxes, m),
    capex: (m) => ref(assetKey.totalAdditions, m),
    loanRepayments: (m) => ref(debtKey.total("repayments"), m),
  };
  const lineRow = (id: CashLine) => {
    const meta = CASH_LINES.find((l) => l.id === id)!;
    const values = plan.lines[id];
    return line({ key: K.line(id), label: meta.label, fmt: "currency", indent: 1, basis: rowTotal(values),
      month: (m) => formula(source[id](m), values[m]) });
  };
  const ins = CASH_LINES.filter((l) => l.sign === 1).map((l) => l.id);
  const outs = CASH_LINES.filter((l) => l.sign === -1).map((l) => l.id);
  const check = roundCents(plan.closing.map((c, m) => c - calc.cashFlow.endingCash[m]));

  const rows: Row[] = [
    section("CASH IN"),
    ...ins.map(lineRow),
    line({ key: K.cashIn, label: "Total cash in", fmt: "currency", emphasis: "subtotal", basis: rowTotal(plan.cashIn),
      month: (m) => sumOf(ins.map((id) => ref(K.line(id), m)), plan.cashIn[m]) }),
    blank(),
    section("CASH OUT"),
    ...outs.map(lineRow),
    line({ key: K.cashOut, label: "Total cash out", fmt: "currency", emphasis: "subtotal", basis: rowTotal(plan.cashOut),
      month: (m) => sumOf(outs.map((id) => ref(K.line(id), m)), plan.cashOut[m]) }),
    blank(),
    line({ key: K.net, label: "Net cash flow", fmt: "currency", emphasis: "subtotal", warnNegative: true, basis: rowTotal(plan.net),
      month: (m) => formula(`${ref(K.cashIn, m)}-${ref(K.cashOut, m)}`, plan.net[m]) }),
    line({ key: K.opening, label: "Opening cash", fmt: "currency",
      basis: (r) => formula(`${FIRST_MONTH_COL}${r}`, plan.opening[0]),
      month: (m) => formula(m === 0 ? configRef(ctx, CONFIG_KEYS.initialCash, S) : ref(K.closing, m - 1), plan.opening[m]) }),
    line({ key: K.closing, label: "Closing cash", fmt: "currency", emphasis: "major", warnNegative: true,
      basis: (r) => formula(`${lastMonthCol(ctx.months)}${r}`, plan.closing[ctx.months - 1]),
      month: (m) => formula(`${ref(K.opening, m)}+${ref(K.net, m)}`, plan.closing[m]) }),
    blank(),
    line({ key: K.check, label: "Check vs Cash_Flow ending cash", fmt: "currency2", italic: true, check: true,
      basis: () => ({ text: "Must be 0 every month" }),
      month: (m) => formula(`ROUND(${ref(K.closing, m)}-${ref(cashFlowKey.endingCash, m)},2)`, check[m]) }),
  ];

  return {
    name: S,
    title: "Cash flow — direct method (cash in / cash out)",
    subtitle: subtitle(ctx.state, "Planned amounts; use the app's cash monitor to compare with actuals"),
    layout: "monthly",
    headers: [`${ctx.months / 12}-year total`],
    rows,
  };
}
