import type { CostCategory } from "@/types/model";
import { negate } from "../series";
import type { CalculatedModel } from "../types";
import type { RowBuilder, StatementRow } from "./table";

const OPEX: { category: CostCategory; label: string; key: "opexRnd" | "opexSm" | "opexGa" }[] = [
  { category: "opex_rnd", label: "Research & Development", key: "opexRnd" },
  { category: "opex_sm", label: "Sales & Marketing", key: "opexSm" },
  { category: "opex_ga", label: "General & Administrative", key: "opexGa" },
];

/** Costs are presented as negatives so every subtotal reads as a straight sum. */
export function incomeStatementRows(calc: CalculatedModel, r: RowBuilder): StatementRow[] {
  const is = calc.incomeStatement;
  const { costs, payroll, revenue } = calc.schedules;
  const rows: StatementRow[] = [r.section("is.section.revenue", "Revenue")];
  const payrollLine = (c: CostCategory, indent: 1 | 2) => {
    const values = payroll.byCategory[c];
    return values.some((v) => v !== 0) ? [r.flow(`is.payroll.${c}`, "Payroll", negate(values), { indent })] : [];
  };

  for (const d of is.revenueByDriver) {
    rows.push(r.flow(`is.revenue.${d.id}`, d.name, d.revenue, { indent: 1, muted: !d.enabled }));
  }
  rows.push(r.flow("is.totalRevenue", "Total Revenue", is.totalRevenue, { style: "subtotal" }));

  rows.push(r.section("is.section.cogs", "Cost of Sales"));
  for (const d of revenue.byDriver.filter((l) => l.directCosts.length > 0)) {
    rows.push(r.flow(`is.direct.${d.id}`, `Direct costs · ${d.name}`, negate(d.directCostTotal), { indent: 1, muted: !d.enabled }));
  }
  for (const c of costs.byDriver.filter((l) => l.category === "cogs")) {
    rows.push(r.flow(`is.cost.${c.id}`, c.name, negate(c.cost), { indent: 1, muted: !c.enabled }));
  }
  rows.push(...payrollLine("cogs", 1));
  rows.push(r.flow("is.cogs", "Total Cost of Sales", negate(is.cogs), { style: "subtotal" }));
  rows.push(r.flow("is.grossProfit", "Gross Profit", is.grossProfit, { style: "total" }));
  rows.push(r.ratio("is.grossMarginPct", "Gross Margin %", is.grossMarginPct, is.grossProfit, is.totalRevenue, { indent: 1 }));

  rows.push(r.section("is.section.opex", "Operating Expenses"));
  for (const { category, label, key } of OPEX) {
    for (const c of costs.byDriver.filter((l) => l.category === category)) {
      rows.push(r.flow(`is.cost.${c.id}`, c.name, negate(c.cost), { indent: 2, muted: !c.enabled }));
    }
    rows.push(...payrollLine(category, 2));
    rows.push(r.flow(`is.${key}`, label, negate(is[key]), { indent: 1 }));
  }
  rows.push(r.flow("is.totalOpex", "Total Operating Expenses", negate(is.totalOpex), { style: "subtotal" }));

  rows.push(r.flow("is.ebitda", "EBITDA", is.ebitda, { style: "total" }));
  rows.push(r.ratio("is.ebitdaMarginPct", "EBITDA Margin %", is.ebitda.map((v, m) => (is.totalRevenue[m] ? v / is.totalRevenue[m] : 0)),
    is.ebitda, is.totalRevenue, { indent: 1 }));
  rows.push(r.flow("is.depreciationAndAmortization", "Depreciation", negate(is.depreciationAndAmortization)));
  rows.push(r.flow("is.ebit", "EBIT", is.ebit, { style: "subtotal" }));
  rows.push(r.flow("is.interestExpense", "Interest Expense", negate(is.interestExpense)));
  rows.push(r.flow("is.ebt", "Earnings Before Tax", is.ebt, { style: "subtotal" }));
  rows.push(r.flow("is.taxes", "Income Taxes", negate(is.taxes)));
  rows.push(r.flow("is.netIncome", "Net Income", is.netIncome, { style: "total" }));
  return rows;
}
