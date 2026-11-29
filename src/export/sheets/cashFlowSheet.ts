import { FIRST_MONTH_COL, lastMonthCol, SHEETS } from "../cellRegistry";
import { subtitle, type ExportContext } from "../context";
import { blank, formula, line, rowTotal, section, type CellSpec, type Row, type SheetPlan } from "../layout";
import { assetKey } from "./assetsSheet";
import { debtKey } from "./debtSheet";
import { CONFIG_KEYS, configRef } from "./inputsSheet";
import { balanceKey } from "./balanceSheetSheet";
import { incomeKey } from "./incomeStatementSheet";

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
  buffer: "cf.buffer",
  headroom: "cf.headroom",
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
    flow(K.capex, "− Asset purchases (CapEx)", cf.capexAdditions,
      (m) => formula(`-${ref(assetKey.totalAdditions, m)}`, cf.capexAdditions[m])),
    flow(K.investing, "Investing Cash Flow", cf.investingCashFlow, sumRange(K.capex, K.capex, cf.investingCashFlow),
      { indent: 0, emphasis: "subtotal" }),
    blank(),
    section("FINANCING ACTIVITIES"),
    flow(K.drawdowns, "+ Debt Drawdowns", cf.debtDrawdowns, (m) => formula(ref(debtKey.total("drawdowns"), m), cf.debtDrawdowns[m])),
    flow(K.repayments, "− Debt Principal Repayments", cf.debtRepayments,
      (m) => formula(`-${ref(debtKey.total("repayments"), m)}`, cf.debtRepayments[m])),
    flow(K.financing, "Financing Cash Flow", cf.financingCashFlow, sumRange(K.drawdowns, K.repayments, cf.financingCashFlow),
      { indent: 0, emphasis: "subtotal" }),
    blank(),
    flow(K.netChange, "Net Change in Cash", cf.netChangeInCash,
      (m) => formula(`${ref(K.operating, m)}+${ref(K.investing, m)}+${ref(K.financing, m)}`, cf.netChangeInCash[m]),
      { indent: 0, emphasis: "subtotal" }),
    line({
      key: K.beginningCash, label: "Beginning Cash", fmt: "currency",
      basis: (r) => formula(`${FIRST_MONTH_COL}${r}`, cf.beginningCash[0]),
      month: (m) => formula(m === 0 ? configRef(ctx, CONFIG_KEYS.initialCash, S) : ref(K.endingCash, m - 1), cf.beginningCash[m]),
    }),
    line({
      key: K.endingCash, label: "Ending Cash", fmt: "currency", emphasis: "major",
      basis: (r) => formula(`${lastMonthCol(cf.endingCash.length)}${r}`, cf.endingCash[cf.endingCash.length - 1]),
      month: (m) => formula(`${ref(K.beginningCash, m)}+${ref(K.netChange, m)}`, cf.endingCash[m]),
    }),
    blank(),
    section("CASH MONITOR"),
    line({ key: K.buffer, label: "Minimum cash buffer", fmt: "currency", indent: 1,
      month: (m) => formula(configRef(ctx, CONFIG_KEYS.minCash, S), ctx.state.config.minCashBuffer) }),
    line({ key: K.headroom, label: "Headroom above buffer (red = below)", fmt: "currency", indent: 1, warnNegative: true,
      basis: (r) => formula(`MIN(${FIRST_MONTH_COL}${r}:${lastMonthCol(cf.endingCash.length)}${r})`,
        Math.min(...cf.endingCash.map((c) => c - ctx.state.config.minCashBuffer))),
      month: (m) => formula(`${ref(K.endingCash, m)}-${ref(K.buffer, m)}`, cf.endingCash[m] - ctx.state.config.minCashBuffer) }),
  ];

  return { name: S, title: "Cash flow statement — monthly (indirect method)", subtitle: subtitle(ctx.state), layout: "monthly", headers: [`${ctx.months / 12}-year total`], rows };
}
