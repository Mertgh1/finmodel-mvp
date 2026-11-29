import { sumAbs, total } from "@/engine/annualSummary";
import { add } from "@/engine/series";
import { colLetter, SHEETS } from "../cellRegistry";
import { subtitle, type ExportContext } from "../context";
import { blank, formula, line, roundCents, section, type Row, type SheetPlan } from "../layout";
import { annualTools } from "./annualTools";
import { balanceKey } from "./balanceSheetSheet";
import { cashFlowKey } from "./cashFlowSheet";
import { incomeKey } from "./incomeStatementSheet";

const S = SHEETS.annual;
export const annualKey = (name: string) => `an.${name}`;

/** Annual income statement, year-end balance sheet and annual cash flow. */
export function annualSheet(ctx: ExportContext): SheetPlan {
  const t = annualTools(ctx, S);
  const { incomeStatement: is, balanceSheet: bs, cashFlow: cf } = ctx.calc;
  const k = annualKey;
  const withTotal = (v: number[]) => [...t.sumByYear(v), total(v)];
  const margin = (name: string, label: string, num: string, values: number[]) =>
    t.ratioRow(k(name), label, k(num), k("revenue"), withTotal(values), withTotal(is.totalRevenue));
  const fcf = add(cf.operatingCashFlow, cf.investingCashFlow);
  const check = roundCents(bs.balanceCheck);

  const rows: Row[] = [
    section("INCOME STATEMENT"),
    t.flow(k("revenue"), "Revenue", incomeKey.totalRevenue, is.totalRevenue, { emphasis: "major" }),
    t.growth(k("revenueGrowth"), "Growth vs prior year", k("revenue"), t.sumByYear(is.totalRevenue)),
    t.flow(k("cogs"), "Cost of sales", incomeKey.cogs, is.cogs, { indent: 1 }),
    t.flow(k("grossProfit"), "Gross profit", incomeKey.grossProfit, is.grossProfit, { emphasis: "subtotal" }),
    margin("grossMargin", "Gross margin %", "grossProfit", is.grossProfit),
    t.flow(k("rnd"), "R&D", incomeKey.rnd, is.opexRnd, { indent: 1 }),
    t.flow(k("sm"), "Sales & marketing", incomeKey.sm, is.opexSm, { indent: 1 }),
    t.flow(k("ga"), "G&A", incomeKey.ga, is.opexGa, { indent: 1 }),
    t.flow(k("ebitda"), "EBITDA", incomeKey.ebitda, is.ebitda, { emphasis: "major" }),
    margin("ebitdaMargin", "EBITDA margin %", "ebitda", is.ebitda),
    t.flow(k("da"), "Depreciation", incomeKey.da, is.depreciationAndAmortization, { indent: 1 }),
    t.flow(k("ebit"), "Operating profit (EBIT)", incomeKey.ebit, is.ebit, { emphasis: "subtotal" }),
    t.flow(k("interest"), "Interest expense", incomeKey.interest, is.interestExpense, { indent: 1 }),
    t.flow(k("taxes"), "Income tax", incomeKey.taxes, is.taxes, { indent: 1 }),
    t.flow(k("netIncome"), "Net income", incomeKey.netIncome, is.netIncome, { emphasis: "major" }),
    margin("netMargin", "Net margin %", "netIncome", is.netIncome),
    blank(),
    section("BALANCE SHEET (YEAR END)"),
    t.balance(k("cash"), "Cash", balanceKey.cash, bs.cash, { indent: 1 }),
    t.balance(k("ar"), "Accounts receivable", balanceKey.ar, bs.accountsReceivable, { indent: 1 }),
    t.balance(k("ppe"), "Net fixed assets", balanceKey.netPPE, bs.netPPE, { indent: 1 }),
    t.balance(k("assets"), "Total assets", balanceKey.totalAssets, bs.totalAssets, { emphasis: "major" }),
    t.balance(k("ap"), "Accounts payable", balanceKey.ap, bs.accountsPayable, { indent: 1 }),
    t.balance(k("debt"), "Loans outstanding", balanceKey.debt, bs.debtPrincipal, { indent: 1 }),
    t.balance(k("liabilities"), "Total liabilities", balanceKey.totalLiabilities, bs.totalLiabilities, { emphasis: "subtotal" }),
    t.balance(k("equity"), "Total equity", balanceKey.totalEquity, bs.totalEquity, { emphasis: "subtotal" }),
    t.balance(k("tle"), "Total liabilities & equity", balanceKey.totalLiabilitiesAndEquity, bs.totalLiabilitiesAndEquity, { emphasis: "major" }),
    line({
      key: k("balanceCheck"), label: "Balance check (last col. = Σ|diff| over all months)", fmt: "currency2", italic: true, check: true,
      columns: [
        ...t.YEARS.map((y) => () => formula(ctx.reg.month(balanceKey.balanceCheck, (y + 1) * 12 - 1, S), t.endOfYear(check)[y])),
        () => formula(`SUMPRODUCT(ABS(${ctx.reg.monthRange(balanceKey.balanceCheck, 0, ctx.months - 1, S)}))`, sumAbs(check)),
      ],
    }),
    blank(),
    section("CASH FLOW"),
    t.flow(k("ocf"), "Operating cash flow", cashFlowKey.operating, cf.operatingCashFlow),
    t.flow(k("icf"), "Investing cash flow (CapEx)", cashFlowKey.investing, cf.investingCashFlow),
    line({
      key: k("fcf"), label: "Free cash flow", fmt: "currency", emphasis: "subtotal",
      columns: [...t.YEARS, t.YEARS.length].map((y) => colLetter(1 + y)).map((col, i) => () =>
        formula(`${ctx.reg.cell(k("ocf"), col, S)}+${ctx.reg.cell(k("icf"), col, S)}`, withTotal(fcf)[i])),
    }),
    t.flow(k("fin"), "Financing cash flow", cashFlowKey.financing, cf.financingCashFlow),
    t.flow(k("net"), "Net change in cash", cashFlowKey.netChange, cf.netChangeInCash, { emphasis: "subtotal" }),
    t.balance(k("endingCash"), "Ending cash", cashFlowKey.endingCash, cf.endingCash, { emphasis: "major" }),
  ];

  return {
    name: S,
    title: "Annual financial statements",
    subtitle: subtitle(ctx.state, "Every figure sums or links the monthly statements"),
    layout: "annual",
    headers: t.headers,
    subHeader: t.subHeader,
    rows,
  };
}
