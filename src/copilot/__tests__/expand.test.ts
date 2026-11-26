import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { seriesFromSegments } from "@/engine/inputHelpers";
import { aiProposalToDomain, expandCurve } from "../expand";
import { b2bProposal, SUMMARY } from "./fixtures";

describe("seriesFromSegments / expandCurve", () => {
  it("is zero before the first segment, then compounds; later segments take over", () => {
    const s = seriesFromSegments([
      { fromMonth: 5, value: 100, momGrowthRate: 0.1 },
      { fromMonth: 10, value: 500, momGrowthRate: 0 },
    ]);
    expect(s).toHaveLength(36);
    expect(s.slice(0, 5)).toEqual([0, 0, 0, 0, 0]);
    expect(s[5]).toBe(100);
    expect(s[6]).toBeCloseTo(110, 9);
    expect(s[9]).toBeCloseTo(100 * 1.1 ** 4, 9);
    expect(s.slice(10).every((v) => v === 500)).toBe(true);
  });

  it("handles unsorted and empty curves", () => {
    expect(expandCurve([])).toEqual(Array(36).fill(0));
    const s = expandCurve([{ fromMonth: 20, value: 2, momGrowthPct: 0 }, { fromMonth: 0, value: 1, momGrowthPct: 0 }]);
    expect([s[0], s[19], s[20]]).toEqual([1, 1, 2]);
  });
});

describe("aiProposalToDomain", () => {
  const p = aiProposalToDomain(b2bProposal(), SUMMARY);

  it("expands every series to exactly 36 months", () => {
    const series = [
      ...p.revenueDrivers.flatMap((d) => [d.pricePerUnit, d.volume, d.monthlyAmount]),
      ...p.costDrivers.map((d) => d.monthlyInputs),
    ];
    for (const s of series) expect(s).toHaveLength(36);
    const wholesale = p.revenueDrivers[0].monthlyAmount;
    expect(wholesale[4]).toBe(0);
    expect(wholesale[5]).toBe(40_000);
    expect(wholesale[6]).toBeCloseTo(42_800, 6);
  });

  it("keeps existing ids for updates and mints new ids for additions", () => {
    expect(p.costDrivers[1].id).toBe("cost-store-rent");
    expect(p.costDrivers[0].id).toMatch(/^cost-/);
    expect(p.costDrivers[0].id).not.toBe("cost-store-rent");
    expect(p.revenueDrivers.every((d) => d.enabled)).toBe(true);
  });

  it("treats an unknown targetId as a new item", () => {
    const ai = b2bProposal();
    ai.capexItems[0].targetId = "does-not-exist";
    expect(aiProposalToDomain(ai, SUMMARY).capexItems[0].id).not.toBe("does-not-exist");
  });

  it("fixes percent-vs-decimal slips and discloses them", () => {
    const ai = b2bProposal();
    ai.costDrivers.push({ targetId: null, name: "Wholesale COGS", category: "cogs", type: "percent_of_revenue",
      monthlyInputs: [{ fromMonth: 0, value: 55, momGrowthPct: 0 }] });
    ai.debtItems.push({ targetId: null, name: "Loan", principal: 1e5, annualInterestRate: 9, startMonth: 2, termMonths: 24 });
    const out = aiProposalToDomain(ai, SUMMARY);
    expect(out.costDrivers.at(-1)!.monthlyInputs[0]).toBeCloseTo(0.55, 12);
    expect(out.debtItems[0].annualInterestRate).toBeCloseTo(0.09, 12);
    expect(out.filledGaps).toHaveLength(3);
  });

  it("rejects out-of-range values with a ZodError", () => {
    const ai = b2bProposal();
    ai.capexItems[0].purchaseMonth = 40;
    expect(() => aiProposalToDomain(ai, SUMMARY)).toThrow(ZodError);
    const ai2 = b2bProposal();
    ai2.revenueDrivers[0].monthlyAmount = [{ fromMonth: 0, value: 1e6, momGrowthPct: 1e12 }]; // (1e10)^35 overflows to Infinity
    expect(() => aiProposalToDomain(ai2, SUMMARY)).toThrow(ZodError);
  });
});
