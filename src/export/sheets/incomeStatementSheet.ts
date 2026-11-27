import { total } from "@/engine/annualSummary";
import type { CostCategory } from "@/types/model";
import { BASIS_COL, SHEETS } from "../cellRegistry";
import { byId, subtitle, type ExportContext } from "../context";
import { blank, formula, line, rowTotal, section, sumOf, type CellSpec, type Row, type SheetPlan } from "../layout";
import { assumptionKey, CONFIG_KEYS } from "./assumptionsSheet";
import { scheduleKey } from "./schedulesSheet";

const S = SHEETS.income;
const OPEX: { category: CostCategory; key: string; label: string; value: "opexRnd" | "opexSm" | "opexGa" }[] = [
  { category: "opex_rnd", key: "is.opex.rnd", label: "Total R&D", value: "opexRnd" },
  { category: "opex_sm", key: "is.opex.sm", label: "Total Sales & Marketing", value: "opexSm" },
  { category: "opex_ga", key: "is.opex.ga", label: "Total G&A", value: "opexGa" },
];

export const incomeKey = {
  revenue: (id: string) => `is.rev.${id}`,
  cost: (id: string) => `is.cost.${id}`,
  totalRevenue: "is.totalRevenue",
  unitsSold: "is.unitsSold",
  cogs: "is.cogs",
  grossProfit: "is.grossProfit",
  grossMargin: "is.grossMargin",
  totalOpex: "is.totalOpex",
  ebitda: "is.ebitda",
  da: "is.da",
  ebit: "is.ebit",
  interest: "is.interest",
  ebt: "is.ebt",
  taxes: "is.taxes",
  netIncome: "is.netIncome",
};

/** Costs are positive on this sheet; subtotals subtract them (Gross Profit = Revenue − COGS). */
export function incomeStatementSheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const is = calc.incomeStatement;
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const A = (key: string, m: number) => reg.month(key, m, S);
  const diff = (a: string, b: string, values: number[]) => (m: number) => formula(`${ref(a, m)}-${ref(b, m)}`, values[m]);
  const flow = (key: string, label: string, month: (m: number) => CellSpec, values: number[], extra: Partial<Parameters<typeof line>[0]> = {}) =>
    line({ key, label, fmt: "currency", basis: rowTotal(values), month, ...extra });

  const rows: Row[] = [section("REVENUE")];
  for (const d of ctx.revenue) {
    const values = byId(is.revenueByDriver, d.id).revenue;
    const month = d.type === "monthly_direct"
      ? (m: number) => formula(A(assumptionKey.revenue(d.id, "monthlyAmount"), m), values[m])
      : (m: number) => formula(
          `${A(assumptionKey.revenue(d.id, "pricePerUnit"), m)}*${A(assumptionKey.revenue(d.id, "volume"), m)}`,
          values[m]);
    rows.push(flow(incomeKey.revenue(d.id), d.name, month, values, { indent: 1 }));
  }
  rows.push(flow(incomeKey.totalRevenue, "Total Revenue",
    (m) => sumOf(ctx.revenue.map((d) => ref(incomeKey.revenue(d.id), m)), is.totalRevenue[m]),
    is.totalRevenue, { emphasis: "major" }));

  const unitDrivers = ctx.revenue.filter((d) => d.type === "unit_price_volume");
  const units = calc.schedules.revenue.unitsSold;
  rows.push(flow(incomeKey.unitsSold, "Memo: Units Sold (Price × Volume drivers)",
    (m) => sumOf(unitDrivers.map((d) => A(assumptionKey.revenue(d.id, "volume"), m)), units[m]),
    units, { fmt: "number", italic: true, indent: 1 }));

  // Variable costs follow their linked streams (or everything when unlinked).
  const linked = (ids: string[]) => ctx.revenue.filter((d) => ids.includes(d.id));
  const revenueBase = (ids: string[], m: number) => {
    if (ids.length === 0) return ref(incomeKey.totalRevenue, m);
    const refs = linked(ids).map((d) => ref(incomeKey.revenue(d.id), m));
    return refs.length ? `SUM(${refs.join(",")})` : "0";
  };
  const unitBase = (ids: string[], m: number) => {
    if (ids.length === 0) return ref(incomeKey.unitsSold, m);
    const refs = linked(ids).filter((d) => d.type === "unit_price_volume")
      .map((d) => A(assumptionKey.revenue(d.id, "volume"), m));
    return refs.length ? `SUM(${refs.join(",")})` : "0";
  };

  const costLine = (category: CostCategory) => ctx.costs.filter((c) => c.category === category).map((d) => {
    const values = byId(calc.schedules.costs.byDriver, d.id).cost;
    const input = (m: number) => A(assumptionKey.cost(d.id), m);
    const f = (m: number) =>
      d.type === "fixed_monthly" ? input(m)
      : d.type === "percent_of_revenue" ? `${input(m)}*${revenueBase(d.linkedStreamIds, m)}`
      : `${input(m)}*${unitBase(d.linkedStreamIds, m)}`;
    return flow(incomeKey.cost(d.id), d.name, (m) => formula(f(m), values[m]), values, { indent: 1 });
  });
  const costRefs = (category: CostCategory, m: number) =>
    ctx.costs.filter((c) => c.category === category).map((d) => ref(incomeKey.cost(d.id), m));

  rows.push(
    blank(), section("COST OF GOODS SOLD"), ...costLine("cogs"),
    flow(incomeKey.cogs, "Total COGS", (m) => sumOf(costRefs("cogs", m), is.cogs[m]), is.cogs, { emphasis: "subtotal" }),
    blank(),
    flow(incomeKey.grossProfit, "Gross Profit", diff(incomeKey.totalRevenue, incomeKey.cogs, is.grossProfit), is.grossProfit, { emphasis: "major" }),
    line({
      key: incomeKey.grossMargin, label: "Gross Margin %", fmt: "percent", italic: true, indent: 1,
      basis: () => {
        const rev = reg.cell(incomeKey.totalRevenue, BASIS_COL, S);
        const gp = reg.cell(incomeKey.grossProfit, BASIS_COL, S);
        const totalRevenue = total(is.totalRevenue);
        return formula(`IF(${rev}=0,0,${gp}/${rev})`, totalRevenue === 0 ? 0 : total(is.grossProfit) / totalRevenue);
      },
      month: (m) => formula(`IF(${ref(incomeKey.totalRevenue, m)}=0,0,${ref(incomeKey.grossProfit, m)}/${ref(incomeKey.totalRevenue, m)})`, is.grossMarginPct[m]),
    }),
    blank(), section("OPERATING EXPENSES"),
  );
  for (const o of OPEX) {
    rows.push(...costLine(o.category));
    rows.push(flow(o.key, o.label, (m) => sumOf(costRefs(o.category, m), is[o.value][m]), is[o.value],
      { emphasis: "subtotal" }));
  }
  rows.push(
    flow(incomeKey.totalOpex, "Total Operating Expenses",
      (m) => sumOf(OPEX.map((o) => ref(o.key, m)), is.totalOpex[m]), is.totalOpex, { emphasis: "subtotal" }),
    blank(),
    flow(incomeKey.ebitda, "EBITDA", diff(incomeKey.grossProfit, incomeKey.totalOpex, is.ebitda), is.ebitda, { emphasis: "major" }),
    flow(incomeKey.da, "Depreciation & Amortization",
      (m) => formula(reg.month(scheduleKey.totalDepreciation, m, S), is.depreciationAndAmortization[m]), is.depreciationAndAmortization),
    flow(incomeKey.ebit, "EBIT", diff(incomeKey.ebitda, incomeKey.da, is.ebit), is.ebit, { emphasis: "subtotal" }),
    flow(incomeKey.interest, "Interest Expense",
      (m) => formula(reg.month(scheduleKey.totalInterest, m, S), is.interestExpense[m]), is.interestExpense),
    flow(incomeKey.ebt, "Earnings Before Tax (EBT)", diff(incomeKey.ebit, incomeKey.interest, is.ebt), is.ebt, { emphasis: "subtotal" }),
    flow(incomeKey.taxes, "Income Taxes",
      (m) => formula(`IF(${ref(incomeKey.ebt, m)}>0,${ref(incomeKey.ebt, m)}*${reg.scalar(CONFIG_KEYS.taxRate, S)},0)`, is.taxes[m]), is.taxes),
    flow(incomeKey.netIncome, "Net Income", diff(incomeKey.ebt, incomeKey.taxes, is.netIncome), is.netIncome, { emphasis: "major" }),
  );

  return {
    name: S,
    title: "Income Statement",
    subtitle: subtitle(ctx.state, "Costs shown as positive amounts"),
    layout: "monthly",
    headers: ["3-Year Total"],
    rows,
  };
}
