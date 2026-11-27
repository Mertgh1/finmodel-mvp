import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { maxAbs } from "../annualSummary";
import { calculateModel } from "../calculateModel";
import { computeInsights } from "../insights";
import { applyScenario, calculateScenario, delayRule, NEUTRAL_LEVERS } from "../scenarios";
import { runSensitivity } from "../sensitivity";
import { evaluateRule, growthRule, ruleContext, setOverride } from "../rules";

const base = DEFAULT_MODEL_STATE;
const baseCalc = calculateModel(base);

describe("applyScenario", () => {
  it("neutral levers reproduce the base case exactly", () => {
    expect(calculateModel(applyScenario(base, NEUTRAL_LEVERS)).balanceSheet.cash).toEqual(baseCalc.balanceSheet.cash);
  });

  it("revenue level scales revenue; costs follow their own levers", () => {
    const s = calculateModel(applyScenario(base, { ...NEUTRAL_LEVERS, revenueLevelPct: -20 }));
    s.incomeStatement.totalRevenue.forEach((v, m) => expect(v).toBeCloseTo(baseCalc.incomeStatement.totalRevenue[m] * 0.8, 6));
    const fixed = calculateModel(applyScenario(base, { ...NEUTRAL_LEVERS, fixedCostChangePct: 10 }));
    const rentBase = baseCalc.schedules.costs.byDriver.find((c) => c.id === "cost-store-rent")!.cost;
    const rent = fixed.schedules.costs.byDriver.find((c) => c.id === "cost-store-rent")!.cost;
    rent.forEach((v, m) => expect(v).toBeCloseTo(rentBase[m] * 1.1, 6));
  });

  it("delays only streams that launch after Month 1", () => {
    const s = calculateModel(applyScenario(base, { ...NEUTRAL_LEVERS, launchDelayMonths: 3 }));
    const online = (c: typeof s) => c.schedules.revenue.byDriver.find((l) => l.id === "rev-online")!.revenue;
    const store = (c: typeof s) => c.schedules.revenue.byDriver.find((l) => l.id === "rev-flagship")!.revenue;
    expect(online(s)).toEqual(online(baseCalc));
    expect(store(baseCalc)[3]).toBeGreaterThan(0);
    expect(store(s)[3]).toBe(0);
    expect(store(s)[6]).toBeGreaterThan(0);
  });

  it("delayRule moves start, phases and manual months together", () => {
    const r = delayRule(setOverride(growthRule(100, 10, "monthly", 2), 4, 999), 3);
    const v = evaluateRule(r, ruleContext("2027-01", 36));
    expect(v[4]).toBe(0);
    expect(v[5]).toBe(100);
    expect(v[7]).toBe(999);
  });

  it("worst < base < best on the seed model, and every scenario balances", () => {
    const [w, b, x] = (["worst", "base", "best"] as const).map((id) => calculateScenario(base, id));
    expect(computeInsights(w).endingCash).toBeLessThan(computeInsights(b).endingCash);
    expect(computeInsights(x).endingCash).toBeGreaterThan(computeInsights(b).endingCash);
    for (const c of [w, b, x]) expect(maxAbs(c.balanceSheet.balanceCheck)).toBeLessThan(1e-6);
  });
});

describe("computeInsights", () => {
  it("finds the lowest cash, funding need and profitability months", () => {
    const i = computeInsights(baseCalc);
    expect(i.minCash).toBe(Math.min(...baseCalc.balanceSheet.cash));
    expect(i.fundingNeed).toBe(Math.max(0, -i.minCash));
    if (i.firstProfitMonth !== null) expect(baseCalc.incomeStatement.ebitda[i.firstProfitMonth]).toBeGreaterThan(0);
    if (i.sustainedProfitMonth !== null) {
      expect(baseCalc.incomeStatement.ebitda.slice(i.sustainedProfitMonth).every((v) => v > 0)).toBe(true);
    }
    expect(i.revenueByYear).toHaveLength(3);
  });
});

describe("runSensitivity", () => {
  const r = runSensitivity(base, "endingCash");
  it("ranks inputs by swing and brackets the base result", () => {
    expect(r.items.length).toBeGreaterThan(8);
    for (let i = 1; i < r.items.length; i++) expect(r.items[i - 1].swing).toBeGreaterThanOrEqual(r.items[i].swing);
    const vol = r.items.find((i) => i.key === "vol-rev-online")!;
    expect(vol.low).toBeLessThan(r.base);
    expect(vol.high).toBeGreaterThan(r.base);
    const rent = r.items.find((i) => i.key === "cost-cost-store-rent")!;
    expect(rent.high).toBeLessThan(rent.low); // more cost → less cash
  });
  it("skips disabled streams", () => {
    expect(r.items.some((i) => i.key.includes("rev-membership"))).toBe(false);
  });
});
