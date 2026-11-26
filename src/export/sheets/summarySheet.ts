import { endOfYear, ratioByYear, sumAbs, sumByYear, total } from "@/engine/annualSummary";
import { MONTHS_PER_YEAR } from "@/engine/inputHelpers";
import { add } from "@/engine/series";
import type { MonthlySeries } from "@/types/model";
import { colLetter, GRID, monthCol, sheetPrefix, SHEETS } from "../cellRegistry";
import { monthDates, subtitle, type ExportContext } from "../context";
import { blank, formula, line, roundCents, section, type CellSpec, type Row, type SheetPlan } from "../layout";
import { balanceKey } from "./balanceSheetSheet";
import { cashFlowKey } from "./cashFlowSheet";
import { incomeKey } from "./incomeStatementSheet";

const S = SHEETS.summary;
const YEARS = [0, 1, 2] as const;
/** Columns B, C, D = Year 1–3; E = 3-year total (flows) or ending balance. */
const yearCol = (y: number) => colLetter(1 + y);
const TOTAL_COL = colLetter(4);
const lastMonthOfYear = (y: number) => (y + 1) * MONTHS_PER_YEAR - 1;

export const summaryKey = (name: string) => `sum.${name}`;

export function summarySheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const is = calc.incomeStatement;
  const cf = calc.cashFlow;
  const bs = calc.balanceSheet;
  const self = (key: string, col: string) => reg.cell(key, col, S);

  /** Flow: Year n = SUM of that year's 12 months; total = SUM(B:D). */
  const flow = (name: string, label: string, source: string, values: MonthlySeries, extra: Partial<Parameters<typeof line>[0]> = {}) => {
    const years = sumByYear(values);
    return line({
      key: summaryKey(name), label, fmt: "currency", ...extra,
      columns: [
        ...YEARS.map((y) => () => formula(`SUM(${reg.monthRange(source, y * MONTHS_PER_YEAR, lastMonthOfYear(y), S)})`, years[y])),
        (r: number) => formula(`SUM(${yearCol(0)}${r}:${yearCol(2)}${r})`, total(values)),
      ],
    });
  };
  /** Balance: Year n = closing month; last column = ending balance of month 36. */
  const balance = (name: string, label: string, source: string, values: MonthlySeries, extra: Partial<Parameters<typeof line>[0]> = {}) => {
    const years = endOfYear(values);
    return line({
      key: summaryKey(name), label, fmt: "currency", ...extra,
      columns: [
        ...YEARS.map((y) => () => formula(reg.month(source, lastMonthOfYear(y), S), years[y])),
        (r: number) => formula(`${yearCol(2)}${r}`, years[2]),
      ],
    });
  };
  /** Margin rows recomputed from the annual totals on this sheet. */
  const margin = (name: string, label: string, num: string, numValues: MonthlySeries) => {
    const years = ratioByYear(numValues, is.totalRevenue);
    const rev = total(is.totalRevenue);
    const cell = (col: string, v: number) => () =>
      formula(`IF(${self(summaryKey("revenue"), col)}=0,0,${self(summaryKey(num), col)}/${self(summaryKey("revenue"), col)})`, v);
    return line({
      key: summaryKey(name), label, fmt: "percent", italic: true, indent: 1,
      columns: [...YEARS.map((y) => cell(yearCol(y), years[y])), cell(TOTAL_COL, rev === 0 ? 0 : total(numValues) / rev)],
    });
  };

  const check = roundCents(bs.balanceCheck);
  const fcfValues = add(cf.operatingCashFlow, cf.capexAdditions);
  const fcfYears = sumByYear(fcfValues);
  const fcfCell = (col: string, v: number) => () =>
    formula(`${self(summaryKey("ocf"), col)}+${self(summaryKey("capex"), col)}`, v);

  const rows: Row[] = [
    section("INCOME STATEMENT"),
    flow("revenue", "Total Revenue", incomeKey.totalRevenue, is.totalRevenue, { emphasis: "major" }),
    flow("grossProfit", "Gross Profit", incomeKey.grossProfit, is.grossProfit),
    margin("grossMargin", "Gross Margin %", "grossProfit", is.grossProfit),
    flow("ebitda", "EBITDA", incomeKey.ebitda, is.ebitda, { emphasis: "major" }),
    margin("ebitdaMargin", "EBITDA Margin %", "ebitda", is.ebitda),
    flow("netIncome", "Net Income", incomeKey.netIncome, is.netIncome, { emphasis: "major" }),
    margin("netMargin", "Net Margin %", "netIncome", is.netIncome),
    blank(),
    section("CASH FLOW"),
    flow("ocf", "Operating Cash Flow", cashFlowKey.operating, cf.operatingCashFlow),
    flow("capex", "CapEx", cashFlowKey.capex, cf.capexAdditions),
    line({
      key: summaryKey("fcf"), label: "Free Cash Flow (OCF − CapEx)", fmt: "currency", emphasis: "subtotal",
      columns: [...YEARS.map((y) => fcfCell(yearCol(y), fcfYears[y])), fcfCell(TOTAL_COL, total(fcfValues))],
    }),
    balance("endingCash", "Ending Cash", cashFlowKey.endingCash, cf.endingCash, { emphasis: "major" }),
    blank(),
    section("BALANCE SHEET"),
    balance("totalAssets", "Total Assets", balanceKey.totalAssets, bs.totalAssets, { emphasis: "major" }),
    balance("debt", "Debt Outstanding", balanceKey.debt, bs.debtPrincipal),
    balance("equity", "Total Equity", balanceKey.totalEquity, bs.totalEquity),
    balance("tle", "Total Liabilities & Equity", balanceKey.totalLiabilitiesAndEquity, bs.totalLiabilitiesAndEquity, { emphasis: "major" }),
    line({
      key: summaryKey("balanceCheck"), label: "Balance Check (total col. = Σ|diff|)", fmt: "currency2", italic: true,
      columns: [
        ...YEARS.map((y) => () => formula(reg.month(balanceKey.balanceCheck, lastMonthOfYear(y), S), endOfYear(check)[y])),
        () => formula(`SUMPRODUCT(ABS(${reg.monthRange(balanceKey.balanceCheck, 0, 35, S)}))`,
          sumAbs(check)),
      ],
    }),
  ];

  const dates = monthDates(ctx.state.config.startDate, 36);
  const headerRef = (m: number) => `${sheetPrefix(SHEETS.income)}${monthCol(m)}$${GRID.dateRow}`;
  const subHeader: CellSpec[] = [
    ...YEARS.map((y) => formula(headerRef(lastMonthOfYear(y)), dates[lastMonthOfYear(y)])),
    formula(headerRef(35), dates[35]),
  ];

  return {
    name: S,
    title: "Executive Summary",
    subtitle: subtitle(ctx.state, "Annual rollups link live to the monthly statements"),
    layout: "annual",
    headers: ["Year 1", "Year 2", "Year 3", "3-Year Total / Ending"],
    subHeader,
    rows,
  };
}
