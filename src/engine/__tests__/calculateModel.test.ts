import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import type { Asset, ModelState } from "@/types/model";

const MODEL_MONTHS = 36; // the seed model is a 3-year horizon
import { calculateModel } from "../calculateModel";
import { DAYS_PER_MONTH } from "../types";

const TOLERANCE = 1e-6;
const months = Array.from({ length: MODEL_MONTHS }, (_, m) => m);

const withState = (patch: (s: ModelState) => ModelState): ModelState =>
  patch(structuredClone(DEFAULT_MODEL_STATE));

function expectBalanced(state: ModelState) {
  const { balanceSheet } = calculateModel(state);
  expect(balanceSheet.balanceCheck).toHaveLength(MODEL_MONTHS);
  for (const m of months) {
    expect(Math.abs(balanceSheet.balanceCheck[m]), `month ${m}`).toBeLessThan(TOLERANCE);
  }
}

describe("calculateModel: balance sheet integrity", () => {
  it("balances in all 36 months on DEFAULT_MODEL_STATE", () => {
    expectBalanced(DEFAULT_MODEL_STATE);
  });

  it("balances with every driver enabled", () => {
    expectBalanced(
      withState((s) => ({
        ...s,
        revenueDrivers: s.revenueDrivers.map((d) => ({ ...d, enabled: true })),
      })),
    );
  });

  it("balances with no drivers, capex or debt (cash = paid-in capital)", () => {
    const empty = withState((s) => ({ ...s, revenueDrivers: [], costDrivers: [], payroll: [], assets: [], debtItems: [] }));
    expectBalanced(empty);
    const model = calculateModel(empty);
    expect(model.balanceSheet.cash.every((c) => c === empty.config.initialCash)).toBe(true);
  });

  it("ending cash on the cash flow statement equals balance sheet cash", () => {
    const model = calculateModel(DEFAULT_MODEL_STATE);
    expect(model.balanceSheet.cash).toEqual(model.cashFlow.endingCash);
    expect(model.cashFlow.beginningCash[0]).toBe(DEFAULT_MODEL_STATE.config.initialCash);
    for (const m of months.slice(1)) {
      expect(model.cashFlow.beginningCash[m]).toBe(model.cashFlow.endingCash[m - 1]);
    }
  });
});

describe("calculateModel: CapEx", () => {
  const item: Asset = {
    id: "capex-test", name: "Test Equipment", enabled: true, unitId: "bu-store", category: "Equipment",
    purchaseMonth: 5, cost: 36_000, usefulLifeMonths: 36, method: "straight_line", decliningRatePct: 0, salvageValue: 0,
  };
  const noCapex = withState((s) => ({ ...s, assets: [] }));
  const withCapex = withState((s) => ({ ...s, assets: [item] }));
  const base = calculateModel(noCapex);
  const model = calculateModel(withCapex);

  it("increases Gross PP&E by the purchase amount from the purchase month", () => {
    for (const m of months) {
      const expected = m >= item.purchaseMonth ? item.cost : 0;
      expect(model.balanceSheet.grossPPE[m] - base.balanceSheet.grossPPE[m]).toBeCloseTo(expected, 9);
    }
  });

  it("starts straight-line depreciation the month AFTER purchase", () => {
    const dep = model.incomeStatement.depreciationAndAmortization;
    for (const m of months) {
      const expected = m > item.purchaseMonth ? item.cost / item.usefulLifeMonths : 0;
      expect(dep[m]).toBeCloseTo(expected, 9);
    }
    const last = MODEL_MONTHS - 1;
    const monthsDepreciated = last - item.purchaseMonth;
    expect(model.balanceSheet.accumulatedDepreciation[last]).toBeCloseTo(1_000 * monthsDepreciated, 9);
    expect(model.balanceSheet.netPPE[last]).toBeCloseTo(item.cost - 1_000 * monthsDepreciated, 9);
  });

  it("reduces Cash by the purchase amount in the purchase month", () => {
    const delta = (m: number) => model.balanceSheet.cash[m] - base.balanceSheet.cash[m];
    for (const m of months.filter((m) => m < item.purchaseMonth)) expect(delta(m)).toBeCloseTo(0, 9);
    expect(delta(item.purchaseMonth)).toBeCloseTo(-item.cost, 9);
    expect(model.cashFlow.capexAdditions[item.purchaseMonth]).toBe(-item.cost);
    // Later months recover at most the tax shield on depreciation, never the full outlay.
    for (const m of months.filter((m) => m >= item.purchaseMonth)) expect(delta(m)).toBeLessThan(0);
  });

  it("keeps the balance sheet balanced", () => expectBalanced(withCapex));

  it("ignores disabled CapEx items", () => {
    const disabled = calculateModel(withState((s) => ({ ...s, assets: [{ ...item, enabled: false }] })));
    expect(disabled.balanceSheet.cash).toEqual(base.balanceSheet.cash);
  });
});

describe("calculateModel: working capital (DSO)", () => {
  const dso = (days: number) => withState((s) => ({ ...s, config: { ...s.config, dsoDays: days } }));
  const cashBasis = calculateModel(dso(0));
  const slowPay = calculateModel(dso(45));

  it("sets AR = revenue × DSO / days-per-month", () => {
    expect(cashBasis.balanceSheet.accountsReceivable.every((v) => v === 0)).toBe(true);
    for (const m of months) {
      const expected = (slowPay.incomeStatement.totalRevenue[m] * 45) / DAYS_PER_MONTH;
      expect(slowPay.balanceSheet.accountsReceivable[m]).toBeCloseTo(expected, 6);
    }
  });

  it("shifts Cash into AR one-for-one without changing Net Income", () => {
    expect(slowPay.incomeStatement.netIncome).toEqual(cashBasis.incomeStatement.netIncome);
    for (const m of months) {
      const arDelta = slowPay.balanceSheet.accountsReceivable[m] - cashBasis.balanceSheet.accountsReceivable[m];
      const cashDelta = slowPay.balanceSheet.cash[m] - cashBasis.balanceSheet.cash[m];
      expect(arDelta).toBeGreaterThanOrEqual(0);
      expect(cashDelta + arDelta).toBeCloseTo(0, 6);
    }
  });

  it("keeps the balance sheet balanced at any DSO", () => {
    for (const days of [0, 15, 45, 120]) expectBalanced(dso(days));
  });
});

describe("calculateModel: debt (no circularity)", () => {
  const model = calculateModel(DEFAULT_MODEL_STATE);
  const loan = DEFAULT_MODEL_STATE.debtItems[0];
  const line = model.schedules.debt.byItem[0];

  it("charges interest on the beginning-of-month balance", () => {
    expect(model.incomeStatement.interestExpense[loan.startMonth]).toBe(0);
    for (const m of months) {
      expect(line.interest[m]).toBeCloseTo((line.beginningBalance[m] * loan.annualInterestRate) / 12, 9);
    }
  });

  it("amortises principal straight-line after the draw month", () => {
    expect(model.cashFlow.debtDrawdowns[loan.startMonth]).toBe(loan.principal);
    expect(model.cashFlow.debtRepayments[loan.startMonth]).toBe(0);
    expect(model.cashFlow.debtRepayments[loan.startMonth + 1]).toBeCloseTo(-loan.principal / loan.termMonths, 9);
    expect(model.balanceSheet.debtPrincipal[MODEL_MONTHS - 1]).toBeCloseTo(loan.principal / loan.termMonths, 6);
  });
});

describe("calculateModel: income statement", () => {
  it("only taxes positive EBT", () => {
    const { incomeStatement: is } = calculateModel(DEFAULT_MODEL_STATE);
    const rate = DEFAULT_MODEL_STATE.config.corporateTaxRate;
    for (const m of months) {
      expect(is.taxes[m]).toBeCloseTo(is.ebt[m] > 0 ? is.ebt[m] * rate : 0, 9);
      expect(is.netIncome[m]).toBeCloseTo(is.ebt[m] - is.taxes[m], 9);
    }
    expect(is.ebt.some((v) => v < 0)).toBe(true); // seed has early losses: exercises the branch
  });
});
