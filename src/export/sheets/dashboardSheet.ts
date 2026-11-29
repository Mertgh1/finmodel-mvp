import { total } from "@/engine/annualSummary";
import { buildUnitPnl } from "@/engine/unitPnl";
import { SHEETS } from "../cellRegistry";
import { subtitle, type ExportContext } from "../context";
import { blank, section, type Row, type SheetPlan } from "../layout";
import { annualTools } from "./annualTools";
import { cashFlowKey } from "./cashFlowSheet";
import { costKey } from "./costsSheet";
import { incomeKey } from "./incomeStatementSheet";
import { unitKey } from "./unitPnlSheet";

const S = SHEETS.dashboard;
export const dashKey = (name: string) => `db.${name}`;

/** One page for executives and investors: growth, profitability, cash and team by year. */
export function dashboardSheet(ctx: ExportContext): SheetPlan {
  const t = annualTools(ctx, S);
  const { incomeStatement: is, cashFlow: cf, schedules } = ctx.calc;
  const k = dashKey;
  const withTotal = (v: number[]) => [...t.sumByYear(v), total(v)];
  const withEnd = (v: number[]) => { const e = t.endOfYear(v); return [...e, e[e.length - 1]]; };
  const units = buildUnitPnl(ctx.calc);
  const buffer = ctx.state.config.minCashBuffer;
  const headroom = cf.endingCash.map((c) => c - buffer);

  const rows: Row[] = [
    section("GROWTH"),
    t.flow(k("revenue"), "Revenue", incomeKey.totalRevenue, is.totalRevenue, { emphasis: "major" }),
    t.growth(k("growth"), "Revenue growth", k("revenue"), t.sumByYear(is.totalRevenue)),
    ...units.filter((u) => !u.central || u.revenue.some((v) => v !== 0)).map((u) =>
      t.flow(k(`unit.${u.id}`), `Revenue — ${u.name}`, unitKey.field(u.id, "revenue"), u.revenue, { indent: 1 })),
    blank(),
    section("PROFITABILITY"),
    t.flow(k("grossProfit"), "Gross profit", incomeKey.grossProfit, is.grossProfit),
    t.ratioRow(k("grossMargin"), "Gross margin", k("grossProfit"), k("revenue"), withTotal(is.grossProfit), withTotal(is.totalRevenue)),
    t.flow(k("ebitda"), "EBITDA", incomeKey.ebitda, is.ebitda, { emphasis: "subtotal" }),
    t.ratioRow(k("ebitdaMargin"), "EBITDA margin", k("ebitda"), k("revenue"), withTotal(is.ebitda), withTotal(is.totalRevenue)),
    t.flow(k("netIncome"), "Net income", incomeKey.netIncome, is.netIncome, { emphasis: "subtotal" }),
    t.ratioRow(k("netMargin"), "Net margin", k("netIncome"), k("revenue"), withTotal(is.netIncome), withTotal(is.totalRevenue)),
    ...units.map((u) => t.flow(k(`ebitda.${u.id}`), `EBITDA — ${u.name}`, unitKey.field(u.id, "ebitda"), u.ebitda, { indent: 1 })),
    blank(),
    section("CASH"),
    t.balance(k("endingCash"), "Cash at year end", cashFlowKey.endingCash, cf.endingCash, { emphasis: "major" }),
    t.aggregate(k("lowestCash"), "Lowest month-end cash", "MIN", cashFlowKey.endingCash, cf.endingCash, { warnNegative: true }),
    t.aggregate(k("avgNet"), "Average monthly net cash flow", "AVERAGE", cashFlowKey.netChange, cf.netChangeInCash),
    t.aggregate(k("monthsBelow"), "Months below the cash buffer", "COUNTNEG", cashFlowKey.headroom, headroom),
    t.flow(k("ocf"), "Operating cash flow", cashFlowKey.operating, cf.operatingCashFlow),
    t.flow(k("capex"), "Asset purchases (CapEx)", cashFlowKey.investing, cf.investingCashFlow),
    blank(),
    section("TEAM"),
    t.balance(k("headcount"), "Headcount at year end", costKey.totalHeadcount, schedules.payroll.headcount, { fmt: "headcount" }),
    t.flow(k("payroll"), "Payroll cost", costKey.totalPayroll, schedules.payroll.total),
    t.ratioRow(k("payrollShare"), "Payroll as % of revenue", k("payroll"), k("revenue"), withTotal(schedules.payroll.total), withTotal(is.totalRevenue)),
    t.ratioRow(k("revPerHead"), "Revenue per year-end employee", k("revenue"), k("headcount"),
      withTotal(is.totalRevenue), withEnd(schedules.payroll.headcount), "currency"),
  ];

  return {
    name: S,
    title: "Executive & investor dashboard",
    subtitle: subtitle(ctx.state, "Key figures by year, all linked live to the monthly model"),
    layout: "annual",
    headers: t.headers,
    subHeader: t.subHeader,
    rows,
  };
}
