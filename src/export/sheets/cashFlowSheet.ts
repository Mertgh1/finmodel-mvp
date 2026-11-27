import { FIRST_MONTH_COL, lastMonthCol, SHEETS } from "../cellRegistry";
import { subtitle, type ExportContext } from "../context";
import { blank, formula, line, rowTotal, section, type CellSpec, type Row, type SheetPlan } from "../layout";
import { CONFIG_KEYS } from "./assumptionsSheet";
import { balanceKey } from "./balanceSheetSheet";
import { incomeKey } from "./incomeStatementSheet";
import { scheduleKey } from "./schedulesSheet";

const S = SHEETS.cashflow;

export const cashFlowKey = {
  netIncome: "cf.netIncome",
  da: "cf.da",
  changeAR: "cf.changeAR",
  changeAP: "cf.changeAP",
  operating: "cf.operating",
  capex: "cf.capex",
  investing: "cf.investing",
  drawdowns: "cf.drawdowns",
  repayments: "cf.repayments",
  financing: "cf.financing",
  netChange: "cf.netChange",
  beginningCash: "cf.beginningCash",
  endingCash: "cf.endingCash",
};

/** Indirect method. Outflows are negative so each section is a straight SUM. */
export function cashFlowSheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const cf = calc.cashFlow;
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const K = cashFlowKey;
  const flow = (key: string, label: string, values: number[], month: (m: number) => CellSpec, extra: Partial<Parameters<typeof line>[0]> = {}) =>
    line({ key, label, fmt: "currency", indent: 1, basis: rowTotal(values), month, ...extra });
  const sumRange = (from: string, to: string, values: number[]) => (m: number) =>
    formula(`SUM(${ref(from, m)}:${ref(to, m)})`, values[m]);

  const rows: Row[] = [
    section("OPERATING ACTIVITIES"),
    flow(K.netIncome, "Net Income", cf.netIncome, (m) => formula(ref(incomeKey.netIncome, m), cf.netIncome[m])),
    flow(K.da, "+ Depreciation & Amortization", cf.depreciationAndAmortization,
      (m) => formula(ref(incomeKey.da, m), cf.depreciationAndAmortization[m])),
    flow(K.changeAR, "− Increase in Accounts Receivable", cf.changeInAccountsReceivable, (m) => formula(
      m === 0 ? `-${ref(balanceKey.ar, 0)}` : `-(${ref(balanceKey.ar, m)}-${ref(balanceKey.ar, m - 1)})`,
      cf.changeInAccountsReceivable[m])),
    flow(K.changeAP, "+ Increase in Accounts Payable", cf.changeInAccountsPayable, (m) => formula(
      m === 0 ? ref(balanceKey.ap, 0) : `${ref(balanceKey.ap, m)}-${ref(balanceKey.ap, m - 1)}`,
      cf.changeInAccountsPayable[m])),
    flow(K.operating, "Operating Cash Flow", cf.operatingCashFlow, sumRange(K.netIncome, K.changeAP, cf.operatingCashFlow),
      { indent: 0, emphasis: "subtotal" }),
    blank(),
    section("INVESTING ACTIVITIES"),
    flow(K.capex, "− CapEx Additions", cf.capexAdditions,
      (m) => formula(`-${ref(scheduleKey.totalAdditions, m)}`, cf.capexAdditions[m])),
    flow(K.investing, "Investing Cash Flow", cf.investingCashFlow, sumRange(K.capex, K.capex, cf.investingCashFlow),
      { indent: 0, emphasis: "subtotal" }),
    blank(),
    section("FINANCING ACTIVITIES"),
    flow(K.drawdowns, "+ Debt Drawdowns", cf.debtDrawdowns, (m) => formula(ref(scheduleKey.totalDrawdowns, m), cf.debtDrawdowns[m])),
    flow(K.repayments, "− Debt Principal Repayments", cf.debtRepayments,
      (m) => formula(`-${ref(scheduleKey.totalRepayments, m)}`, cf.debtRepayments[m])),
    flow(K.financing, "Financing Cash Flow", cf.financingCashFlow, sumRange(K.drawdowns, K.repayments, cf.financingCashFlow),
      { indent: 0, emphasis: "subtotal" }),
    blank(),
    flow(K.netChange, "Net Change in Cash", cf.netChangeInCash,
      (m) => formula(`${ref(K.operating, m)}+${ref(K.investing, m)}+${ref(K.financing, m)}`, cf.netChangeInCash[m]),
      { indent: 0, emphasis: "subtotal" }),
    line({
      key: K.beginningCash, label: "Beginning Cash", fmt: "currency",
      basis: (r) => formula(`${FIRST_MONTH_COL}${r}`, cf.beginningCash[0]),
      month: (m) => formula(m === 0 ? reg.scalar(CONFIG_KEYS.initialCash, S) : ref(K.endingCash, m - 1), cf.beginningCash[m]),
    }),
    line({
      key: K.endingCash, label: "Ending Cash", fmt: "currency", emphasis: "major",
      basis: (r) => formula(`${lastMonthCol(cf.endingCash.length)}${r}`, cf.endingCash[cf.endingCash.length - 1]),
      month: (m) => formula(`${ref(K.beginningCash, m)}+${ref(K.netChange, m)}`, cf.endingCash[m]),
    }),
  ];

  return { name: S, title: "Cash Flow Statement (Indirect Method)", subtitle: subtitle(ctx.state), layout: "monthly", headers: ["3-Year Total"], rows };
}
