import { beforeEach, describe, expect, it } from "vitest";
import { aiProposalToDomain } from "@/copilot/expand";
import { b2bProposal, SUMMARY } from "@/copilot/__tests__/fixtures";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { maxAbs } from "@/engine/annualSummary";
import { useModelStore } from "../useModelStore";

const initial = useModelStore.getState();
const store = () => useModelStore.getState();
beforeEach(() => useModelStore.setState(initial, true));

describe("applyCopilotChanges", () => {
  const proposal = aiProposalToDomain(b2bProposal(), SUMMARY);

  it("merges adds and updates as ONE audited, balanced change", () => {
    expect(store().applyCopilotChanges(proposal)).toBe(true);
    const s = store();
    expect(s.state.revenueDrivers.map((d) => d.name)).toContain("B2B Wholesale");
    expect(s.state.assets.map((c) => c.name)).toContain("Warehouse shelving");
    expect(s.state.businessUnits.map((u) => u.name)).toContain("Wholesale");
    expect(s.state.payroll.map((p) => p.title)).toContain("Wholesale account manager");
    expect(s.state.costDrivers).toHaveLength(DEFAULT_MODEL_STATE.costDrivers.length + 1); // rent replaced; lease added
    expect(s.calculated.inputs.costDrivers.find((c) => c.id === "cost-store-rent")!.monthlyInputs[12]).toBe(15_000);

    expect(s.auditLog).toHaveLength(1);
    expect(s.auditLog[0].actionLabel).toBe(
      "AI Co-Pilot: added B2B Wholesale, Laser hair removal, Warehouse lease +2 more; updated Store rent");
    expect(s.auditLog[0].filledGaps).toEqual(proposal.filledGaps);
    expect(s.auditLog[0].impacts.some((i) => i.metric === "totalRevenue")).toBe(true);
    expect(maxAbs(s.calculated.balanceSheet.balanceCheck)).toBeLessThan(1e-6);
  });

  it("undoes in one click", () => {
    store().applyCopilotChanges(proposal);
    store().undo();
    expect(store().state).toEqual(DEFAULT_MODEL_STATE);
    expect(store().auditLog[0].actionLabel).toMatch(/^Undo: AI Co-Pilot/);
  });

  it("returns false and leaves the model alone for an invalid proposal", () => {
    const bad = structuredClone(proposal);
    bad.assets[0].cost = -5;
    expect(store().applyCopilotChanges(bad)).toBe(false);
    expect(store().state).toBe(DEFAULT_MODEL_STATE);
    expect(store().lastError).toMatch(/rejected/);
  });
});

describe("attachAuditNote", () => {
  it("stores the note on the matching entry without touching history", () => {
    store().updateConfig({ dsoDays: 45 });
    store().updateConfig({ dpoDays: 10 });
    const [latest, older] = store().auditLog;
    store().attachAuditNote(older.id, "Higher DSO parks cash in receivables.");
    const s = store();
    expect(s.auditLog.find((e) => e.id === older.id)!.note).toBe("Higher DSO parks cash in receivables.");
    expect(s.auditLog.find((e) => e.id === latest.id)!.note).toBeUndefined();
    expect(s.history).toHaveLength(2);
  });
});
