import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import type { ModelState } from "@/types/model";
import { computeInsights } from "../insights";
import { reviewModel } from "../review";
import { flatRule, growthRule } from "../rules";
import { calculateScenario } from "../scenarios";

function review(state: ModelState) {
  const base = calculateScenario(state, "base");
  return reviewModel({
    state, base, baseInsights: computeInsights(base), worstInsights: computeInsights(calculateScenario(state, "worst")),
    money: (v) => `$${Math.round(v)}`, month: (m) => `M${m + 1}`,
  });
}
const ids = (s: ModelState) => review(s).map((f) => f.id);
const clone = () => structuredClone(DEFAULT_MODEL_STATE);

describe("reviewModel", () => {
  it("flags the worst case running out of cash on the seed model, but not the base", () => {
    const found = ids(DEFAULT_MODEL_STATE);
    expect(found).toContain("worst-cash");
    expect(found).not.toContain("cash-negative");
  });

  it("puts a base-case cash shortfall first, as critical", () => {
    const s = clone();
    s.config.initialCash = 50_000;
    const findings = review(s);
    expect(findings[0]).toMatchObject({ id: "cash-negative", severity: "critical" });
    expect(findings[0].suggestion).toMatch(/raise at least \$\d+/);
  });

  it("catches missing direct costs, people costs and flat rent", () => {
    const s = clone();
    s.costDrivers = s.costDrivers.filter((c) => c.category !== "cogs" && !/payroll|salar/i.test(c.name));
    s.costDrivers.find((c) => c.id === "cost-store-rent")!.rule = flatRule(14_000, 1);
    const found = ids(s);
    expect(found).toEqual(expect.arrayContaining(["no-cogs-rev-online", "no-cogs-rev-flagship", "no-people", "rent-cost-store-rent"]));
  });

  it("warns about very fast growth and flat prices on long horizons", () => {
    const s = clone();
    s.revenueDrivers[0].volume = growthRule(900, 15, "monthly");
    s.revenueDrivers[0].price = flatRule(65);
    const found = ids(s);
    expect(found).toContain("growth-rev-online");
    expect(found).toContain("price-rev-online");
  });

  it("notes overheads that do not scale with revenue", () => {
    const s = clone();
    s.revenueDrivers[0].volume = growthRule(900, 9, "monthly");
    s.costDrivers = s.costDrivers.map((c) => (c.type === "fixed_monthly" ? { ...c, rule: { ...c.rule, phases: [] } } : c));
    expect(ids(s)).toContain("costs-dont-scale");
  });

  it("notes zero tax, instant payment, leftover debt and items outside the horizon", () => {
    const s = clone();
    s.config = { ...s.config, corporateTaxRate: 0, dsoDays: 0 };
    s.debtItems[0].termMonths = 60;
    s.capexItems.push({ id: "late", name: "Year-4 Fit-out", enabled: true, purchaseMonth: 40, amount: 1000, usefulLifeMonths: 12 });
    expect(ids(s)).toEqual(expect.arrayContaining(["tax-zero", "dso-zero", "debt-left", "outside-horizon"]));
  });

  it("orders findings critical → warning → info", () => {
    const s = clone();
    s.config.initialCash = 0;
    const sev = review(s).map((f) => f.severity);
    const rank = { critical: 0, warning: 1, info: 2 } as const;
    for (let i = 1; i < sev.length; i++) expect(rank[sev[i - 1]]).toBeLessThanOrEqual(rank[sev[i]]);
  });
});
