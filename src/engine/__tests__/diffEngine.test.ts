import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import type { ModelState } from "@/types/model";
import { calculateModel } from "../calculateModel";
import { computeModelDiff, summarizeYears } from "../diffEngine";

const base = DEFAULT_MODEL_STATE;
const baseCalc = calculateModel(base);
const meta = { id: "t", timestamp: 0 };

function diff(next: ModelState, label = "test") {
  return computeModelDiff(base, next, baseCalc, calculateModel(next), label, meta);
}

describe("computeModelDiff", () => {
  it("returns null when nothing changed", () => {
    expect(computeModelDiff(base, structuredClone(base), baseCalc, calculateModel(base), "noop")).toBeNull();
  });

  it("reports exact Y1–Y3 deltas (next − prev) for a revenue change", () => {
    const next = structuredClone(base);
    next.revenueDrivers[0].volume = next.revenueDrivers[0].volume.map((v) => v * 2);
    const entry = diff(next, "Updated Online Direct Sales volume")!;
    const prevY = summarizeYears(baseCalc);
    const nextY = summarizeYears(calculateModel(next));

    expect(entry.actionLabel).toBe("Updated Online Direct Sales volume");
    expect(entry.id).toBe("t");
    for (const year of [1, 2, 3] as const) {
      const rev = entry.impacts.find((i) => i.metric === "totalRevenue" && i.year === year)!;
      expect(rev.delta).toBe(nextY.totalRevenue[year - 1] - prevY.totalRevenue[year - 1]);
      expect(rev.delta).toBeGreaterThan(0);
      expect(rev.formatted).toMatch(new RegExp(`^Y${year} Revenue \\+\\$`));
    }
    expect(entry.impacts.some((i) => i.metric === "capex")).toBe(false); // zero deltas omitted
  });

  it("flags only the line items that changed", () => {
    const next = structuredClone(base);
    next.config.dsoDays = 30;
    const { changedMetrics } = diff(next)!;
    expect(changedMetrics).toEqual(expect.arrayContaining(["bs.accountsReceivable", "bs.cash", "cf.changeInAccountsReceivable"]));
    expect(changedMetrics).not.toContain("is.totalRevenue");
    expect(changedMetrics).not.toContain("is.netIncome");
    expect(changedMetrics).not.toContain("bs.balanceCheck");
  });

  it("records rows for added or removed drivers", () => {
    const next = structuredClone(base);
    next.capexItems = next.capexItems.slice(1);
    const { changedMetrics, impacts } = diff(next)!;
    expect(changedMetrics).toContain(`sch.capex.${base.capexItems[0].id}.additions`);
    expect(impacts.find((i) => i.metric === "capex" && i.year === 1)!.delta).toBe(-base.capexItems[0].amount);
  });

  it("logs input-only changes (e.g. rename) with no impacts", () => {
    const next = structuredClone(base);
    next.revenueDrivers[0].name = "Web Store";
    const entry = diff(next)!;
    expect(entry).not.toBeNull();
    expect(entry.impacts).toEqual([]);
  });
});
