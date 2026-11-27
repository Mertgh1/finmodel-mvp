import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { maxAbs } from "@/engine/annualSummary";
import { useModelStore } from "../useModelStore";

const initial = useModelStore.getState();
const store = () => useModelStore.getState();

beforeEach(() => useModelStore.setState(initial, true));

describe("useModelStore", () => {
  it("recalculates, logs and records history on every mutation", () => {
    store().updateConfig({ dsoDays: 30 });
    const s = store();
    expect(s.state.config.dsoDays).toBe(30);
    expect(s.calculated.balanceSheet.accountsReceivable[0]).toBeGreaterThan(0);
    expect(s.auditLog).toHaveLength(1);
    expect(s.auditLog[0].actionLabel).toBe("Set DSO to 30 days");
    expect(s.lastChangedMetrics).toContain("bs.accountsReceivable");
    expect(s.history).toEqual([DEFAULT_MODEL_STATE]);
  });

  it("prepends newer audit entries", () => {
    store().updateConfig({ dsoDays: 30 });
    store().updateRevenueDriver("rev-online", { enabled: false });
    expect(store().auditLog.map((e) => e.actionLabel)).toEqual(["Disabled Online Direct Sales", "Set DSO to 30 days"]);
  });

  it("undo restores the previous state and logs the reversal", () => {
    store().removeCapexItem("capex-store-buildout");
    store().undo();
    const s = store();
    expect(s.state).toEqual(DEFAULT_MODEL_STATE);
    expect(s.history).toHaveLength(0);
    expect(s.auditLog[0].actionLabel).toBe("Undo: Removed Store Buildout");
  });

  it("rejects schema-invalid updates without touching state", () => {
    store().updateConfig({ corporateTaxRate: 1.5 });
    const s = store();
    expect(s.state).toBe(DEFAULT_MODEL_STATE);
    expect(s.auditLog).toHaveLength(0);
    expect(s.lastError).toMatch(/corporateTaxRate/);
  });

  it("ignores no-op updates", () => {
    store().updateConfig({ dsoDays: DEFAULT_MODEL_STATE.config.dsoDays });
    expect(store().auditLog).toHaveLength(0);
    expect(store().history).toHaveLength(0);
  });

  it("updateRule changes the rule and the months it produces", () => {
    const rule = { ...store().state.revenueDrivers[0].volume, startMonth: 2, startValue: 1000, phases: [
      { fromMonth: 2, growthPct: 10, basis: "monthly" as const, resetValue: null },
    ] };
    store().updateRule({ kind: "revenue", id: "rev-online", field: "volume" }, rule);
    const v = store().calculated.inputs.revenueDrivers[0].volume;
    expect(v.slice(0, 2)).toEqual([0, 0]);
    expect(v[2]).toBe(1000);
    expect(v[3]).toBeCloseTo(1100, 9);
    expect(store().auditLog[0].actionLabel).toBe("Updated Online Direct Sales volume rule");
  });

  it("setCellOverride types one month by hand and can return it to the rule", () => {
    const target = { kind: "cost", id: "cost-store-rent" } as const;
    store().setCellOverride(target, 5, 20_000);
    const rent = () => store().calculated.inputs.costDrivers.find((c) => c.id === "cost-store-rent")!.monthlyInputs;
    expect(rent()[5]).toBe(20_000);
    expect(rent()[6]).toBe(14_000);
    expect(store().auditLog[0].actionLabel).toBe("Set Store Rent M6 manually");
    store().setCellOverride(target, 5, null);
    expect(rent()[5]).toBe(14_000);
    expect(store().state.costDrivers.find((c) => c.id === "cost-store-rent")!.rule.overrides).toEqual([]);
  });

  it("changing the horizon resizes every series", () => {
    store().updateConfig({ horizonYears: 5 });
    const s = store();
    expect(s.calculated.months).toHaveLength(60);
    expect(s.calculated.balanceSheet.cash).toHaveLength(60);
    expect(s.auditLog[0].actionLabel).toBe("Set horizon to 5 years");
    expect(maxAbs(s.calculated.balanceSheet.balanceCheck)).toBeLessThan(1e-6);
  });

  it("add/remove every item type keeps the balance sheet balanced", () => {
    const s = store();
    s.addRevenueDriver("recurring_mrr");
    s.addCostDriver("cogs");
    s.addCapexItem();
    s.addDebtItem();
    expect(maxAbs(store().calculated.balanceSheet.balanceCheck)).toBeLessThan(1e-6);
    const last = store().state;
    s.removeRevenueDriver(last.revenueDrivers.at(-1)!.id);
    s.removeDebtItem(last.debtItems.at(-1)!.id);
    expect(store().auditLog).toHaveLength(6);
    expect(maxAbs(store().calculated.balanceSheet.balanceCheck)).toBeLessThan(1e-6);
  });

  it("resetToDefault restores the seed and is undoable", () => {
    store().updateConfig({ initialCash: 1 });
    store().resetToDefault();
    expect(store().state).toEqual(DEFAULT_MODEL_STATE);
    store().undo();
    expect(store().state.config.initialCash).toBe(1);
  });
});
