import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { migrateModel } from "@/types/migrate";
import type { ModelState } from "@/types/model";
import { maxAbs } from "../annualSummary";
import { calculateModel } from "../calculateModel";
import { buildDirectCashFlow } from "../cashDirect";
import { flatRule, growthRule } from "../rules";
import { calculateScenario } from "../scenarios";
import { buildUnitPnl } from "../unitPnl";

const clone = (): ModelState => structuredClone(DEFAULT_MODEL_STATE);
const calc = calculateModel(DEFAULT_MODEL_STATE);
const driver = (c: typeof calc, id: string) => c.schedules.revenue.byDriver.find((d) => d.id === id)!;
const dc = (c: typeof calc, id: string, costId: string) => driver(c, id).directCosts.find((x) => x.id === costId)!.cost;
const close = (a: number[], b: number[]) => a.forEach((v, m) => expect(v).toBeCloseTo(b[m], 6));

describe("revenue drivers and direct costs", () => {
  it("prices per unit/session × volume and applies each direct-cost kind", () => {
    const styling = driver(calc, "rev-styling");
    const inputs = calc.inputs.revenueDrivers.find((d) => d.id === "rev-styling")!;
    const rate = inputs.directCosts.find((c) => c.id === "dc-styling-time")!.monthlyInputs;
    close(dc(calc, "rev-styling", "dc-styling-time"), styling.units.map((u, m) => (u * 60 / 60) * rate[m]));
    close(dc(calc, "rev-styling", "dc-styling-supplies"), styling.units.map((u) => u * 6));
    close(dc(calc, "rev-styling", "dc-styling-commission"), styling.revenue.map((r) => r * 0.1));
    close(styling.grossProfit, styling.revenue.map((r, m) => r - styling.directCostTotal[m]));
  });

  it("a fixed monthly direct cost (device maintenance) applies while its driver is on", () => {
    const s = clone();
    s.revenueDrivers[2].directCosts.push({ id: "maint", name: "Device maintenance", kind: "fixed_monthly", rule: flatRule(400, 3), minutesPerUnit: 0 });
    expect(dc(calculateModel(s), "rev-styling", "maint")[5]).toBe(400);
    s.revenueDrivers[2].enabled = false;
    expect(dc(calculateModel(s), "rev-styling", "maint").every((v) => v === 0)).toBe(true);
  });

  it("COGS = all direct costs (+ COGS-category general costs); payables only on purchases", () => {
    close(calc.incomeStatement.cogs, calc.schedules.revenue.directCosts);
    const s = clone();
    s.payroll.push({ id: "p-prod", title: "Production staff", enabled: true, unitId: "bu-store", category: "cogs", headcount: flatRule(2), monthlySalary: 3_000, annualRaisePct: 0, employerCostPct: 0 });
    const c = calculateModel(s);
    close(c.incomeStatement.cogs, c.schedules.revenue.directCosts.map((v) => v + 6_000));
    close(c.balanceSheet.accountsPayable, c.schedules.revenue.directCosts.map((v) => (v * 30) / 30));
  });

  it("percent-of-revenue general costs follow their unit or the company", () => {
    const s = clone();
    s.costDrivers.push({ id: "c-roy", name: "Royalty", enabled: true, unitId: "bu-store", category: "opex_sm", type: "percent_of_revenue", rule: flatRule(0.05), revenueScope: "unit" });
    const c = calculateModel(s);
    const storeRev = driver(c, "rev-store").revenue.map((v, m) => v + driver(c, "rev-styling").revenue[m]);
    close(c.schedules.costs.byDriver.find((x) => x.id === "c-roy")!.cost, storeRev.map((v) => v * 0.05));
    s.costDrivers.at(-1)!.revenueScope = "company";
    const c2 = calculateModel(s);
    close(c2.schedules.costs.byDriver.find((x) => x.id === "c-roy")!.cost, c2.incomeStatement.totalRevenue.map((v) => v * 0.05));
  });
});

describe("payroll", () => {
  it("headcount × salary with raises each anniversary, plus employer costs", () => {
    const assoc = calc.schedules.payroll.byRole.find((r) => r.id === "pay-associates")!;
    expect(assoc.headcount[1]).toBe(0);
    expect(assoc.headcount[2]).toBe(4);
    expect(assoc.headcount[15]).toBe(6); // hiring step in M16
    expect(assoc.salaries[11]).toBeCloseTo(4 * 3_800, 6);
    expect(assoc.salaries[12]).toBeCloseTo(4 * 3_800 * 1.04, 6); // raise in M13
    close(assoc.cost, assoc.salaries.map((v) => v * 1.15));
    expect(calc.schedules.payroll.headcount[20]).toBe(9);
  });

  it("flows into operating expenses by category", () => {
    const payroll = calc.schedules.payroll.byCategory;
    const general = (cat: string) => calc.schedules.costs.byDriver.filter((c) => c.category === cat).reduce((acc, c) => acc.map((v, m) => v + c.cost[m]), new Array(36).fill(0));
    close(calc.incomeStatement.opexSm, general("opex_sm").map((v, m) => v + payroll.opex_sm[m]));
    close(calc.incomeStatement.opexGa, general("opex_ga").map((v, m) => v + payroll.opex_ga[m]));
  });
});

describe("asset register", () => {
  const item = (id: string) => calc.schedules.capex.byItem.find((a) => a.id === id)!;
  it("straight-line from the month after purchase", () => {
    const fit = item("asset-fitout");
    expect(fit.depreciation[1]).toBe(0);
    expect(fit.depreciation[2]).toBeCloseTo(240_000 / 84, 9);
  });

  it("declining balance takes a % of book value, then reaches salvage exactly at end of life", () => {
    const s = clone();
    s.config.horizonYears = 5;
    const c = calculateModel(s);
    const fx = c.schedules.capex.byItem.find((a) => a.id === "asset-fixtures")!;
    expect(fx.depreciation[3]).toBeCloseTo((45_000 * 0.4) / 12, 9);
    expect(fx.depreciation[4]).toBeCloseTo(((45_000 - 1_500) * 0.4) / 12, 9);
    const short = { ...s, assets: [{ ...s.assets[1], usefulLifeMonths: 24 }] };
    const sc = calculateModel(short).schedules.capex.byItem[0];
    expect(sc.netBookValue[26]).toBeCloseTo(2_000, 6);
    expect(sc.depreciation[27]).toBe(0);
  });
});

describe("business-unit P&L and direct cash flow", () => {
  it("units add back to company EBITDA, with or without allocation", () => {
    for (const allocation of ["none", "revenue_share"] as const) {
      const s = clone();
      s.config.allocation = allocation;
      const c = calculateModel(s);
      const units = buildUnitPnl(c);
      const sum = units.reduce((acc, u) => acc.map((v, m) => v + u.ebitda[m]), new Array(36).fill(0));
      expect(maxAbs(sum.map((v, m) => v - c.incomeStatement.ebitda[m]))).toBeLessThan(1e-6);
    }
    const hq = buildUnitPnl(calc).find((u) => u.central)!;
    expect(hq.ebitda.every((v) => Math.abs(v) < 1e-6)).toBe(true); // fully allocated (revenue every month)
  });

  it("reconciles to the indirect cash flow in every scenario and horizon", () => {
    for (const s of [clone(), { ...clone(), config: { ...clone().config, horizonYears: 5 as const } }]) {
      for (const id of ["base", "worst", "best"] as const) {
        const c = calculateScenario(s, id);
        const d = buildDirectCashFlow(c);
        expect(maxAbs(d.net.map((v, m) => v - c.cashFlow.netChangeInCash[m]))).toBeLessThan(1e-6);
        expect(maxAbs(c.balanceSheet.balanceCheck)).toBeLessThan(1e-6);
      }
    }
  });
});

describe("migration from saved v2 models", () => {
  it("moves stream-linked COGS into drivers and CapEx into the asset register", () => {
    const v2 = {
      business: { name: "Old Co", description: "" },
      config: { startDate: "2026-01", currency: "USD", horizonYears: 3, corporateTaxRate: 0.2, dsoDays: 10, dpoDays: 20, initialCash: 1000 },
      revenueDrivers: [{ id: "r1", name: "Widgets", enabled: true, type: "unit_price_volume", price: flatRule(10), volume: growthRule(100, 2), amount: flatRule(0) }],
      costDrivers: [
        { id: "c1", name: "Materials", enabled: true, category: "cogs", type: "per_unit_sold", rule: flatRule(3), linkedStreamIds: ["r1"] },
        { id: "c2", name: "Rent", enabled: true, category: "opex_ga", type: "fixed_monthly", rule: flatRule(500), linkedStreamIds: [] },
      ],
      capexItems: [{ id: "k1", name: "Oven", enabled: true, purchaseMonth: 2, amount: 9_000, usefulLifeMonths: 36 }],
      debtItems: [],
      scenarios: DEFAULT_MODEL_STATE.scenarios,
    };
    const m = migrateModel(v2)!;
    expect(m.version).toBe(4);
    expect(m.revenueDrivers[0]).toMatchObject({ growthMode: "rule", deployments: [{ unitId: "bu-main", openMonth: 0, scalePct: 100 }] });
    expect(m.revenueDrivers[0].directCosts).toEqual([expect.objectContaining({ name: "Materials", kind: "per_unit" })]);
    expect(m.costDrivers.map((c) => c.name)).toEqual(["Rent"]);
    expect(m.assets[0]).toMatchObject({ name: "Oven", cost: 9_000, method: "straight_line" });
    expect(m.businessUnits.some((u) => u.central)).toBe(true);
    expect(maxAbs(calculateModel(m).balanceSheet.balanceCheck)).toBeLessThan(1e-6);
    expect(migrateModel({ nonsense: true })).toBeNull();
  });
});
