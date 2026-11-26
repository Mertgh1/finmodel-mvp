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
  const costLines = calc.schedules.costs.byDriver;
  const rows: StatementRow[] = [r.section("is.section.revenue", "Revenue")];

  for (const d of is.revenueByDriver) {
    rows.push(r.flow(`is.revenue.${d.id}`, d.name, d.revenue, { indent: 1, muted: !d.enabled }));
  }
  rows.push(r.flow("is.totalRevenue", "Total Revenue", is.totalRevenue, { style: "subtotal" }));

  rows.push(r.section("is.section.cogs", "Cost of Goods Sold"));
  for (const c of costLines.filter((l) => l.category === "cogs")) {
    rows.push(r.flow(`is.cost.${c.id}`, c.name, negate(c.cost), { indent: 1, muted: !c.enabled }));
  }
  rows.push(r.flow("is.cogs", "Total COGS", negate(is.cogs), { style: "subtotal" }));
  rows.push(r.flow("is.grossProfit", "Gross Profit", is.grossProfit, { style: "total" }));
  rows.push(
    r.ratio("is.grossMarginPct", "Gross Margin %", is.grossMarginPct, is.grossProfit, is.totalRevenue, {
      indent: 1,
    }),
  );

  rows.push(r.section("is.section.opex", "Operating Expenses"));
  for (const { category, label, key } of OPEX) {
    for (const c of costLines.filter((l) => l.category === category)) {
      rows.push(r.flow(`is.cost.${c.id}`, c.name, negate(c.cost), { indent: 2, muted: !c.enabled }));
    }
    rows.push(r.flow(`is.${key}`, label, negate(is[key]), { indent: 1 }));
  }
  rows.push(r.flow("is.totalOpex", "Total Operating Expenses", negate(is.totalOpex), { style: "subtotal" }));

  rows.push(r.flow("is.ebitda", "EBITDA", is.ebitda, { style: "total" }));
  rows.push(r.flow("is.depreciationAndAmortization", "Depreciation & Amortization", negate(is.depreciationAndAmortization)));
  rows.push(r.flow("is.ebit", "EBIT", is.ebit, { style: "subtotal" }));
  rows.push(r.flow("is.interestExpense", "Interest Expense", negate(is.interestExpense)));
  rows.push(r.flow("is.ebt", "Earnings Before Tax", is.ebt, { style: "subtotal" }));
  rows.push(r.flow("is.taxes", "Income Taxes", negate(is.taxes)));
  rows.push(r.flow("is.netIncome", "Net Income", is.netIncome, { style: "total" }));
  return rows;
}
