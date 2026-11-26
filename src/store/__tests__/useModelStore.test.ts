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

  it("applyGrowthCurve fills 36 months from the start month", () => {
    store().applyGrowthCurve({ kind: "revenue", id: "rev-online", field: "volume" }, 1000, 0.1, 2);
    const v = store().state.revenueDrivers[0].volume;
    expect(v.slice(0, 2)).toEqual([0, 0]);
    expect(v[2]).toBe(1000);
    expect(v[3]).toBeCloseTo(1100, 9);
    expect(v).toHaveLength(36);
    expect(store().auditLog[0].actionLabel).toBe("Applied growth ramp to Online Direct Sales volume");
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
