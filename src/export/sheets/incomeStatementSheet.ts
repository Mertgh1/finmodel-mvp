import { total } from "@/engine/annualSummary";
import { ratio } from "@/engine/series";
import { BASIS_COL, SHEETS } from "../cellRegistry";
import { byId, subtitle, type ExportContext } from "../context";
import { CATEGORY_LABELS } from "../labels";
import { blank, formula, line, rowTotal, section, sumOf, type CellSpec, type Row, type SheetPlan } from "../layout";
import { assetKey } from "./assetsSheet";
import { costKey } from "./costsSheet";
import { debtKey } from "./debtSheet";
import { CONFIG_KEYS, configRef } from "./inputsSheet";
import { revenueKey } from "./revenueSheet";

const S = SHEETS.income;

export const incomeKey = {
  revenue: (id: string) => `is.rev.${id}`,
  totalRevenue: "is.totalRevenue",
  directCosts: "is.directCosts",
  generalCogs: "is.generalCogs",
  payrollCogs: "is.payrollCogs",
  cogs: "is.cogs",
  grossProfit: "is.grossProfit",
  grossMargin: "is.grossMargin",
  rnd: "is.opex.rnd",
  sm: "is.opex.sm",
  ga: "is.opex.ga",
  totalOpex: "is.totalOpex",
  ebitda: "is.ebitda",
  ebitdaMargin: "is.ebitdaMargin",
  da: "is.da",
  ebit: "is.ebit",
  interest: "is.interest",
  ebt: "is.ebt",
  taxes: "is.taxes",
  netIncome: "is.netIncome",
  netMargin: "is.netMargin",
};

/** Costs are positive on this sheet; subtotals subtract them (Gross profit = Revenue − Cost of sales). */
export function incomeStatementSheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const is = calc.incomeStatement;
  const pay = calc.schedules.payroll;
  const K = incomeKey;
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const link = (key: string, values: number[]) => (m: number) => formula(ref(key, m), values[m]);
  const diff = (a: string, b: string, values: number[]) => (m: number) => formula(`${ref(a, m)}-${ref(b, m)}`, values[m]);
  const flow = (key: string, label: string, month: (m: number) => CellSpec, values: number[], extra: Partial<Parameters<typeof line>[0]> = {}) =>
    line({ key, label, fmt: "currency", basis: rowTotal(values), month, ...extra });
  const margin = (key: string, label: string, num: string, values: number[]) => line({
    key, label, fmt: "percent", italic: true, indent: 1,
    basis: () => {
      const rev = reg.cell(K.totalRevenue, BASIS_COL, S);
      const n = reg.cell(num, BASIS_COL, S);
      const t = total(is.totalRevenue);
      return formula(`IF(${rev}=0,0,${n}/${rev})`, t === 0 ? 0 : total(values) / t);
    },
    month: (m) => formula(`IF(${ref(K.totalRevenue, m)}=0,0,${ref(num, m)}/${ref(K.totalRevenue, m)})`, ratio(values, is.totalRevenue)[m]),
  });
  const generalCogs = calc.schedules.costs.purchases.map((v, m) => v - calc.schedules.revenue.directCosts[m]);

  const rows: Row[] = [section("REVENUE")];
  for (const d of ctx.revenue) {
    const values = byId(is.revenueByDriver, d.id).revenue;
    rows.push(flow(K.revenue(d.id), d.name, link(revenueKey.revenue(d.id), values), values, { indent: 1 }));
  }
  rows.push(
    flow(K.totalRevenue, "Total revenue", (m) => sumOf(ctx.revenue.map((d) => ref(K.revenue(d.id), m)), is.totalRevenue[m]),
      is.totalRevenue, { emphasis: "major" }),
    blank(),
    section("COST OF SALES"),
    flow(K.directCosts, "Direct costs of revenue drivers", link(revenueKey.totalDirect, calc.schedules.revenue.directCosts),
      calc.schedules.revenue.directCosts, { indent: 1 }),
    flow(K.generalCogs, "Other cost of sales", link(costKey.general("cogs"), generalCogs), generalCogs, { indent: 1 }),
    flow(K.payrollCogs, "Cost-of-sales payroll", link(costKey.payroll("cogs"), pay.byCategory.cogs), pay.byCategory.cogs, { indent: 1 }),
    flow(K.cogs, "Total cost of sales", (m) => formula(`SUM(${ref(K.directCosts, m)}:${ref(K.payrollCogs, m)})`, is.cogs[m]),
      is.cogs, { emphasis: "subtotal" }),
    blank(),
    flow(K.grossProfit, "Gross profit", diff(K.totalRevenue, K.cogs, is.grossProfit), is.grossProfit, { emphasis: "major" }),
    margin(K.grossMargin, "Gross margin %", K.grossProfit, is.grossProfit),
    blank(),
    section("OPERATING EXPENSES"),
    flow(K.rnd, CATEGORY_LABELS.opex_rnd, link(costKey.category("opex_rnd"), is.opexRnd), is.opexRnd, { indent: 1 }),
    flow(K.sm, CATEGORY_LABELS.opex_sm, link(costKey.category("opex_sm"), is.opexSm), is.opexSm, { indent: 1 }),
    flow(K.ga, CATEGORY_LABELS.opex_ga, link(costKey.category("opex_ga"), is.opexGa), is.opexGa, { indent: 1 }),
    flow(K.totalOpex, "Total operating expenses", (m) => formula(`SUM(${ref(K.rnd, m)}:${ref(K.ga, m)})`, is.totalOpex[m]),
      is.totalOpex, { emphasis: "subtotal" }),
    blank(),
    flow(K.ebitda, "EBITDA", diff(K.grossProfit, K.totalOpex, is.ebitda), is.ebitda, { emphasis: "major" }),
    margin(K.ebitdaMargin, "EBITDA margin %", K.ebitda, is.ebitda),
    flow(K.da, "Depreciation", link(assetKey.totalDepreciation, is.depreciationAndAmortization), is.depreciationAndAmortization),
    flow(K.ebit, "Operating profit (EBIT)", diff(K.ebitda, K.da, is.ebit), is.ebit, { emphasis: "subtotal" }),
    flow(K.interest, "Interest expense", link(debtKey.total("interest"), is.interestExpense), is.interestExpense),
    flow(K.ebt, "Profit before tax", diff(K.ebit, K.interest, is.ebt), is.ebt, { emphasis: "subtotal" }),
    flow(K.taxes, "Income tax",
      (m) => formula(`IF(${ref(K.ebt, m)}>0,${ref(K.ebt, m)}*${configRef(ctx, CONFIG_KEYS.taxRate, S)},0)`, is.taxes[m]), is.taxes),
    flow(K.netIncome, "Net income", diff(K.ebt, K.taxes, is.netIncome), is.netIncome, { emphasis: "major" }),
    margin(K.netMargin, "Net margin %", K.netIncome, is.netIncome),
  );

  return {
    name: S,
    title: "Income statement — monthly",
    subtitle: subtitle(ctx.state, "Costs shown as positive amounts"),
    layout: "monthly",
    headers: [`${ctx.months / 12}-year total`],
    rows,
  };
}
