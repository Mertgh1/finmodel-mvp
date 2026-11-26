import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { sumByYear } from "../annualSummary";
import { calculateModel } from "../calculateModel";
import { allStatementRows, buildStatementTable, STATEMENTS } from "../views";

const calc = calculateModel(DEFAULT_MODEL_STATE);
const row = (id: Parameters<typeof buildStatementTable>[1], period: "annual" | "monthly", key: string) =>
  buildStatementTable(calc, id, period).rows.find((r) => r.key === key)!;

describe("statement views", () => {
  it("has one value per column on every non-section row", () => {
    for (const { id } of STATEMENTS) {
      for (const period of ["annual", "monthly"] as const) {
        const t = buildStatementTable(calc, id, period);
        for (const r of t.rows) expect(r.values.length).toBe(r.style === "section" ? 0 : t.columns.length);
      }
    }
  });

  it("uses unique row keys", () => {
    const keys = allStatementRows(calc).map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("sums flows, takes closing balances, and recomputes ratios annually", () => {
    expect(row("income", "annual", "is.totalRevenue").values).toEqual(sumByYear(calc.incomeStatement.totalRevenue));
    expect(row("balance", "annual", "bs.cash").values).toEqual([11, 23, 35].map((m) => calc.balanceSheet.cash[m]));
    expect(row("cashflow", "annual", "cf.beginningCash").values[0]).toBe(DEFAULT_MODEL_STATE.config.initialCash);
    const gp = sumByYear(calc.incomeStatement.grossProfit);
    const rev = sumByYear(calc.incomeStatement.totalRevenue);
    expect(row("income", "annual", "is.grossMarginPct").values).toEqual(gp.map((g, y) => g / rev[y]));
  });

  it("presents costs as negatives", () => {
    expect(row("income", "monthly", "is.cogs").values[0]).toBe(-calc.incomeStatement.cogs[0]);
  });
});
