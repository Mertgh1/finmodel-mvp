import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { buildCashMonitor } from "../cashMonitor";
import { buildDashboard, sustainedPositiveFrom } from "../dashboard";
import { calculateModel } from "../calculateModel";
import { buildStatementTable } from "../views";

const calc = calculateModel(DEFAULT_MODEL_STATE);

describe("buildCashMonitor", () => {
  it("without actuals the forecast is the plan", () => {
    const mon = buildCashMonitor(DEFAULT_MODEL_STATE, calc);
    mon.months.forEach((x) => expect(x.forecastClosing).toBeCloseTo(calc.cashFlow.endingCash[x.month], 6));
    expect(mon.summary.lastActualMonth).toBeNull();
    expect(mon.summary.cashNow).toBe(DEFAULT_MODEL_STATE.config.initialCash);
  });

  it("re-forecasts from the latest actual bank balance and measures burn and runway", () => {
    const state = structuredClone(DEFAULT_MODEL_STATE);
    const planNet1 = buildCashMonitor(state, calc).months[1].planNet;
    state.cashActuals = [
      { month: 0, values: { receipts: 10_000 }, closingCash: null },
      { month: 1, values: {}, closingCash: 400_000 },
    ];
    const mon = buildCashMonitor(state, calc);
    const m0 = mon.months[0];
    expect(m0.actualNet! - m0.planNet).toBeCloseTo(10_000 - m0.plan.receipts, 6);
    expect(m0.forecastClosing).toBeCloseTo(state.config.initialCash + m0.actualNet!, 6);
    expect(mon.months[1].forecastClosing).toBe(400_000);
    expect(mon.months[2].forecastClosing).toBeCloseTo(400_000 + mon.months[2].planNet, 6);
    expect(mon.summary.lastActualMonth).toBe(1);
    expect(mon.summary.varianceToPlan).toBeCloseTo(400_000 - calc.cashFlow.endingCash[1], 6);
    const loans = (x: typeof m0) => x.plan.loanDrawdowns - x.plan.loanRepayments;
    const burn = ((m0.forecastClosing - state.config.initialCash - loans(m0)) + (400_000 - m0.forecastClosing - loans(mon.months[1]))) / 2;
    expect(mon.summary.monthlyNet).toBeCloseTo(burn, 6);
    expect(mon.months[0].burnNet).toBeCloseTo(m0.actualNet! - loans(m0), 6);
    expect(mon.summary.runwayMonths).toBeCloseTo(400_000 / -burn, 6);
    expect(planNet1).toBeTypeOf("number");
  });

  it("flags months below the buffer", () => {
    const state = { ...DEFAULT_MODEL_STATE, config: { ...DEFAULT_MODEL_STATE.config, minCashBuffer: 10_000_000 } };
    expect(buildCashMonitor(state, calc).summary.firstBelowBuffer).toBe(0);
  });
});

describe("buildDashboard", () => {
  const d = buildDashboard(calc);
  it("summarises years, units and driver economics consistently", () => {
    expect(d.years).toHaveLength(3);
    expect(d.years.reduce((a, y) => a + y.revenue, 0)).toBeCloseTo(d.totalRevenue, 4);
    expect(d.years[0].growth).toBeNull();
    expect(d.units.reduce((a, u) => a + u.share, 0)).toBeCloseTo(1, 9);
    const styling = d.drivers.find((x) => x.id === "rev-styling")!;
    expect(styling.offering).toBe("service");
    expect(styling.pricePerUnit!).toBeGreaterThanOrEqual(90);
    expect(styling.profitPerUnit!).toBeLessThan(styling.pricePerUnit!);
    expect(d.maxCashBurn).toBeCloseTo(DEFAULT_MODEL_STATE.config.initialCash - d.minCash.value, 6);
  });
  it("finds sustained breakeven", () => {
    expect(sustainedPositiveFrom([-1, 2, -1, 3, 4])).toBe(3);
    expect(sustainedPositiveFrom([1, -1])).toBeNull();
  });
});

describe("statement views", () => {
  it("unit P&L and cash in/out views exist and reconcile", () => {
    const units = buildStatementTable(calc, "units", "annual");
    const ebitda = units.rows.filter((r) => r.key.endsWith(".ebitda"));
    expect(ebitda.length).toBe(DEFAULT_MODEL_STATE.businessUnits.length);
    const cash = buildStatementTable(calc, "cashdirect", "monthly");
    expect(cash.rows.find((r) => r.key === "dcf.closing")!.values).toEqual(calc.cashFlow.endingCash);
  });
});
