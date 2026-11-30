import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { maxAbs, total } from "../annualSummary";
import { calculateModel } from "../calculateModel";
import { matureGrowth, rampLevel, rampQuantity, seasonMultipliers } from "../ramp";
import { applyScenario } from "../scenarios";
import { buildUnitPnl } from "../unitPnl";
import { migrateModel, upgradeV3 } from "@/types/migrate";
import type { ModelState, Ramp } from "@/types/model";

const ramp: Ramp = { matureValue: 1000, startPct: 40, monthsToMature: 12, shape: "fast_then_slow", matureGrowthPct: 6 };

describe("ramp-up curve", () => {
  it("starts at startPct, reaches 100% at maturity, grows fast early and slowly later", () => {
    expect(rampLevel(ramp, -1)).toBe(0);
    expect(rampLevel(ramp, 0)).toBeCloseTo(0.4, 12);
    expect(rampLevel(ramp, 12)).toBe(1);
    const gains = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((a) => rampLevel(ramp, a) - rampLevel(ramp, a - 1));
    expect(gains[0]).toBeGreaterThan(gains[11]); // fast then slow
    expect(rampLevel({ ...ramp, shape: "s_curve" }, 6)).toBeCloseTo(0.7, 12); // midpoint of an S-curve
    expect(rampLevel({ ...ramp, monthsToMature: 0 }, 0)).toBe(1);
  });

  it("grows by the mature rate per year after maturity", () => {
    expect(matureGrowth(ramp, 12)).toBe(1);
    expect(matureGrowth(ramp, 24)).toBeCloseTo(1.06, 12);
  });

  it("applies on- and off-season months", () => {
    const m = seasonMultipliers({ onMonths: [11], offMonths: [0, 1], onPct: 30, offPct: 20 });
    expect([m[0], m[1], m[5], m[11]]).toEqual([0.8, 0.8, 1, 1.3]);
    const q = rampQuantity({ ...ramp, startPct: 100, monthsToMature: 0, matureGrowthPct: 0 },
      { onMonths: [11], offMonths: [], onPct: 30, offPct: 0 }, 2, 50, 14, 0);
    expect(q.slice(0, 3)).toEqual([0, 0, 500]);
    expect(q[11]).toBeCloseTo(650, 9); // December, half size
  });
});

describe("one driver sold in several business units", () => {
  const state: ModelState = structuredClone(DEFAULT_MODEL_STATE);
  state.businessUnits.splice(2, 0, { id: "bu-store2", name: "Second store", central: false });
  const styling = state.revenueDrivers.find((d) => d.id === "rev-styling")!;
  styling.deployments.push({ unitId: "bu-store2", openMonth: 18, scalePct: 80 });
  const calc = calculateModel(state);
  const line = calc.schedules.revenue.byDriver.find((d) => d.id === "rev-styling")!;

  it("splits revenue, units and direct costs by unit, each opening on its own date", () => {
    const [store, second] = line.byUnit;
    expect(second.revenue.slice(0, 18).every((v) => v === 0)).toBe(true);
    expect(second.units[18]).toBeCloseTo(store.units[3] * 0.8, 9); // both just opened: 30% of mature, 80% size
    expect(line.revenue.map((v, m) => v - store.revenue[m] - second.revenue[m]).every((v) => Math.abs(v) < 1e-6)).toBe(true);
    expect(total(line.directCostTotal)).toBeCloseTo(total(store.directCost) + total(second.directCost), 4);
  });

  it("each unit's P&L carries its own share and the model still balances", () => {
    const units = buildUnitPnl(calc);
    const s2 = units.find((u) => u.id === "bu-store2")!;
    expect(total(s2.revenue)).toBeCloseTo(total(line.byUnit[1].revenue), 4);
    expect(maxAbs(calc.balanceSheet.balanceCheck)).toBeLessThan(1e-6);
    const sum = units.reduce((a, u) => a.map((v, m) => v + u.ebitda[m]), new Array(calc.months.length).fill(0));
    expect(maxAbs(sum.map((v, m) => v - calc.incomeStatement.ebitda[m]))).toBeLessThan(1e-6);
  });

  it("scenarios delay openings and scale the mature level", () => {
    const worst = applyScenario(state, { ...state.scenarios.worst, launchDelayMonths: 3, revenueLevelPct: -20 });
    const s = worst.revenueDrivers.find((d) => d.id === "rev-styling")!;
    expect(s.deployments.map((x) => x.openMonth)).toEqual([6, 21]);
    expect(s.ramp.matureValue).toBeCloseTo(styling.ramp.matureValue * 0.8, 9);
  });
});

describe("v3 → v4 upgrade", () => {
  it("keeps v3 drivers as custom rules sold in their unit from Month 1", () => {
    const v3 = structuredClone(DEFAULT_MODEL_STATE) as unknown as Record<string, unknown>;
    const drivers = (v3.revenueDrivers as Record<string, unknown>[]).map((d) => {
      const { deployments, growthMode, ramp: r, season, ...rest } = d as Record<string, unknown> & { deployments: { unitId: string }[] };
      void growthMode; void r; void season;
      return { ...rest, unitId: deployments[0].unitId };
    });
    const m = migrateModel({ ...v3, version: 3, revenueDrivers: drivers })!;
    expect(m.version).toBe(4);
    expect(m.revenueDrivers[0]).toMatchObject({ growthMode: "rule", deployments: [{ unitId: "bu-online", openMonth: 0, scalePct: 100 }] });
    expect(upgradeV3({ revenueDrivers: [] }).revenueDrivers).toEqual([]);
  });
});
