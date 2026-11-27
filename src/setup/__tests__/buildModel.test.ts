import { describe, expect, it } from "vitest";
import { maxAbs } from "@/engine/annualSummary";
import { calculateModel } from "@/engine/calculateModel";
import { emptyAnswers, newCapexAnswer, newLoanAnswer, newStreamAnswer, type SetupAnswers } from "../answers";
import { buildModelFromAnswers } from "../buildModel";

function answers(): SetupAnswers {
  const a = emptyAnswers(new Date(2026, 10, 15)); // → starts 2026-12
  a.businessName = "Acme Coffee";
  a.horizonYears = 4;
  a.streams = [
    { ...newStreamAnswer(), id: "s-cafe", name: "Café sales", kind: "units", startVolume: 3000, price: 4.5,
      growthPct: 2, priceRaisePct: 5, season: "summer_peak", directCost: "per_unit", directCostValue: 1.2 },
    { ...newStreamAnswer(), id: "s-subs", name: "Bean subscriptions", kind: "subscription", startMonth: 5,
      startVolume: 50, price: 25, growthPct: 8, directCost: "percent", directCostValue: 35 },
    { ...newStreamAnswer(), id: "s-cater", name: "Catering", kind: "monthly", startAmount: 6000,
      growthPct: 20, growthBasis: "annual_smooth", directCost: "per_unit", directCostValue: 30 },
  ];
  a.capex = [{ ...newCapexAnswer(), amount: 48_000, month: 1, lifeYears: 4 }];
  a.loans = [{ ...newLoanAnswer(), amount: 80_000, ratePct: 7.5, termYears: 2.5 }];
  return a;
}

describe("buildModelFromAnswers", () => {
  const model = buildModelFromAnswers(answers());
  const calc = calculateModel(model);

  it("carries the brief and settings", () => {
    expect(model.business.name).toBe("Acme Coffee");
    expect(model.config).toMatchObject({ startDate: "2026-12", horizonYears: 4, corporateTaxRate: 0.25 });
    expect(calc.months).toHaveLength(48);
  });

  it("turns each stream into the right revenue rules", () => {
    const [cafe, subs, cater] = model.revenueDrivers;
    expect(cafe.type).toBe("unit_price_volume");
    expect(cafe.volume.phases[0]).toMatchObject({ growthPct: 2, basis: "monthly" });
    expect(cafe.volume.seasonality).not.toBeNull();
    expect(cafe.price.phases[0]).toMatchObject({ growthPct: 5, basis: "annual_step" });
    expect(subs.type).toBe("recurring_mrr");
    expect(subs.volume.startMonth).toBe(5);
    expect(cater.type).toBe("monthly_direct");
    expect(cater.amount.phases[0]).toMatchObject({ growthPct: 20, basis: "annual_smooth" });
  });

  it("ties each stream's direct cost to that stream only", () => {
    const direct = model.costDrivers.filter((c) => c.category === "cogs");
    expect(direct.map((c) => [c.type, c.linkedStreamIds])).toEqual([
      ["per_unit_sold", ["s-cafe"]],
      ["percent_of_revenue", ["s-subs"]],
      ["percent_of_revenue", ["s-cater"]], // per-unit falls back to % for a monthly stream
    ]);
    expect(direct[1].rule.startValue).toBeCloseTo(0.35, 12);
  });

  it("adds operating costs with yearly raises, skipping excluded ones", () => {
    const team = model.costDrivers.find((c) => c.name === "Salaries & team")!;
    expect(team.rule.phases[0]).toMatchObject({ growthPct: 4, basis: "annual_step" });
    const a = answers();
    a.costs[1].include = false;
    expect(buildModelFromAnswers(a).costDrivers.some((c) => c.name === "Rent")).toBe(false);
  });

  it("converts years to months for CapEx and loans", () => {
    expect(model.capexItems[0]).toMatchObject({ usefulLifeMonths: 48, purchaseMonth: 1 });
    expect(model.debtItems[0]).toMatchObject({ termMonths: 30, annualInterestRate: 0.075 });
  });

  it("produces a balanced model", () => {
    expect(maxAbs(calc.balanceSheet.balanceCheck)).toBeLessThan(1e-6);
    expect(calc.incomeStatement.totalRevenue[0]).toBeGreaterThan(0);
  });
});
