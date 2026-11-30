import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { maxAbs } from "@/engine/annualSummary";
import { newAsset, newCostDriver, newDebtItem, newDirectCost, newPayrollRole, newRevenueDriver } from "../factories";
import { useModelStore } from "../useModelStore";

const initial = useModelStore.getState();
const store = () => useModelStore.getState();
const balanced = () => expect(maxAbs(store().calculated.balanceSheet.balanceCheck)).toBeLessThan(1e-6);

beforeEach(() => useModelStore.setState(initial, true));

describe("useModelStore", () => {
  it("recalculates, logs and records history on every mutation", () => {
    store().updateConfig({ dsoDays: 30 });
    const s = store();
    expect(s.calculated.balanceSheet.accountsReceivable[0]).toBeGreaterThan(0);
    expect(s.auditLog[0].actionLabel).toBe("Set DSO to 30 days");
    expect(s.lastChangedMetrics).toContain("bs.accountsReceivable");
    expect(s.history).toEqual([DEFAULT_MODEL_STATE]);
  });

  it("updates, disables and undoes items", () => {
    store().updateItem("revenueDrivers", "rev-online", { enabled: false });
    expect(store().auditLog[0].actionLabel).toBe("Disabled Online product sales");
    store().removeItem("assets", "asset-fitout");
    store().undo();
    expect(store().auditLog[0].actionLabel).toBe("Undo: Removed Store fit-out");
    expect(store().state.assets.some((a) => a.id === "asset-fitout")).toBe(true);
  });

  it("rejects schema-invalid updates and ignores no-ops", () => {
    store().updateConfig({ corporateTaxRate: 1.5 });
    expect(store().state).toBe(DEFAULT_MODEL_STATE);
    expect(store().lastError).toMatch(/corporateTaxRate/);
    store().updateConfig({ dsoDays: DEFAULT_MODEL_STATE.config.dsoDays });
    expect(store().history).toHaveLength(0);
  });

  it("adds, edits and removes a driver's direct costs", () => {
    store().addDirectCost("rev-styling", { ...newDirectCost("fixed_monthly", "service"), id: "maint" });
    expect(store().auditLog[0].actionLabel).toBe("Added Device maintenance to Styling sessions");
    store().updateDirectCost("rev-styling", "maint", { name: "Laser maintenance" });
    expect(store().state.revenueDrivers.find((d) => d.id === "rev-styling")!.directCosts.at(-1)!.name).toBe("Laser maintenance");
    store().removeDirectCost("rev-styling", "maint");
    expect(store().state.revenueDrivers.find((d) => d.id === "rev-styling")!.directCosts.some((c) => c.id === "maint")).toBe(false);
    balanced();
  });

  it("duplicates an asset with a new id", () => {
    store().duplicateItem("assets", "asset-laptops");
    const copy = store().state.assets.at(-1)!;
    expect(copy.name).toBe("Laptops & IT (copy)");
    expect(copy.id).not.toBe("asset-laptops");
    balanced();
  });

  it("removing a business unit moves its items to the central unit; the central unit stays", () => {
    store().removeItem("businessUnits", "bu-store");
    const s = store().state;
    expect(s.businessUnits.map((u) => u.id)).toEqual(["bu-online", "bu-hq"]);
    expect(s.revenueDrivers.find((d) => d.id === "rev-store")!.deployments.map((x) => x.unitId)).toEqual(["bu-hq"]);
    expect(s.assets.find((a) => a.id === "asset-fitout")!.unitId).toBe("bu-hq");
    store().removeItem("businessUnits", "bu-hq");
    expect(store().state.businessUnits.some((u) => u.id === "bu-hq")).toBe(true);
  });

  it("edits rules of every kind and types single months by hand", () => {
    store().setCellOverride({ kind: "headcount", id: "pay-dev" }, 12, 2);
    expect(store().calculated.schedules.payroll.byRole.find((r) => r.id === "pay-dev")!.headcount[12]).toBe(2);
    expect(store().auditLog[0].actionLabel).toBe("Set Web developer headcount M13 manually");
    store().setCellOverride({ kind: "direct", id: "rev-online", costId: "dc-online-product" }, 3, 30);
    expect(store().calculated.inputs.revenueDrivers[0].directCosts[0].monthlyInputs[3]).toBe(30);
    store().setCellOverride({ kind: "cost", id: "cost-store-rent" }, 5, 20_000);
    store().setCellOverride({ kind: "cost", id: "cost-store-rent" }, 5, null);
    expect(store().state.costDrivers.find((c) => c.id === "cost-store-rent")!.rule.overrides).toEqual([]);
    balanced();
  });

  it("records and clears cash actuals without touching the plan", () => {
    const cashBefore = store().calculated.balanceSheet.cash;
    store().setCashActual(0, "receipts", 50_000);
    store().setActualClosingCash(0, 700_000);
    expect(store().state.cashActuals).toEqual([{ month: 0, values: { receipts: 50_000 }, closingCash: 700_000 }]);
    expect(store().calculated.balanceSheet.cash).toEqual(cashBefore);
    store().setCashActual(0, "receipts", null);
    store().setActualClosingCash(0, null);
    expect(store().state.cashActuals).toEqual([]);
  });

  it("add/remove every item type keeps the balance sheet balanced; horizon resizes", () => {
    const s = store();
    s.addItem("revenueDrivers", newRevenueDriver("service", "unit_price_volume", "bu-store"));
    s.addItem("costDrivers", newCostDriver("opex_sm", "bu-online"));
    s.addItem("payroll", newPayrollRole("bu-hq"));
    s.addItem("assets", newAsset("bu-store"));
    s.addItem("debtItems", newDebtItem());
    balanced();
    store().updateConfig({ horizonYears: 5 });
    expect(store().calculated.balanceSheet.cash).toHaveLength(60);
    balanced();
    store().resetToDefault();
    expect(store().state).toEqual(DEFAULT_MODEL_STATE);
  });
});
