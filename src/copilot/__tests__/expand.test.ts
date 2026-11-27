import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { evaluateRule, ruleContext } from "@/engine/rules";
import { aiProposalToDomain, curveToRule } from "../expand";
import { b2bProposal, SUMMARY } from "./fixtures";

const ctx = ruleContext("2027-01", 36);

describe("curveToRule", () => {
  it("turns segments into a start, growth and later phases", () => {
    const rule = curveToRule([
      { fromMonth: 5, value: 100, growthPct: 10, basis: "monthly" },
      { fromMonth: 10, value: 500, growthPct: 0, basis: "monthly" },
      { fromMonth: 20, value: null, growthPct: 2, basis: "monthly" },
    ]);
    const s = evaluateRule(rule, ctx);
    expect(s).toHaveLength(36);
    expect(s.slice(0, 5)).toEqual([0, 0, 0, 0, 0]);
    expect(s[5]).toBe(100);
    expect(s[6]).toBeCloseTo(110, 9);
    expect(s[10]).toBe(500); // jump to a new level
    expect(s[19]).toBe(500);
    expect(s[20]).toBeCloseTo(510, 9); // continues from the previous level, +2%
  });

  it("is all zero for an empty curve", () => {
    expect(evaluateRule(curveToRule([]), ctx)).toEqual(Array(36).fill(0));
  });
});

describe("aiProposalToDomain", () => {
  const p = aiProposalToDomain(b2bProposal(), SUMMARY);

  it("produces rules, not monthly arrays", () => {
    const wholesale = evaluateRule(p.revenueDrivers[0].amount, ctx);
    expect(wholesale[4]).toBe(0);
    expect(wholesale[5]).toBe(40_000);
    expect(wholesale[6]).toBeCloseTo(42_800, 6);
    expect(p.revenueDrivers[0].price.startValue).toBe(0);
  });

  it("keeps existing ids for updates and mints new ids for additions", () => {
    expect(p.costDrivers[1].id).toBe("cost-store-rent");
    expect(p.costDrivers[0].id).toMatch(/^cost-/);
    expect(p.costDrivers[0].id).not.toBe("cost-store-rent");
    expect(p.revenueDrivers.every((d) => d.enabled)).toBe(true);
  });

  it("links costs to streams by name, including streams added in the same proposal", () => {
    const cogs = p.costDrivers.find((c) => c.name === "Wholesale COGS")!;
    expect(cogs.linkedStreamIds).toEqual([p.revenueDrivers[0].id]);
    const ai = b2bProposal();
    ai.costDrivers[2].linkedTo = ["rev-online", "Flagship Store Revenue", "No Such Stream"];
    expect(aiProposalToDomain(ai, SUMMARY).costDrivers[2].linkedStreamIds).toEqual(["rev-online", "rev-flagship"]);
  });

  it("treats an unknown targetId as a new item", () => {
    const ai = b2bProposal();
    ai.capexItems[0].targetId = "does-not-exist";
    expect(aiProposalToDomain(ai, SUMMARY).capexItems[0].id).not.toBe("does-not-exist");
  });

  it("fixes percent-vs-decimal slips and discloses them", () => {
    const ai = b2bProposal();
    ai.costDrivers[2].monthlyInputs = [{ fromMonth: 0, value: 55, growthPct: 0, basis: "monthly" }];
    ai.debtItems.push({ targetId: null, name: "Loan", principal: 1e5, annualInterestRate: 9, startMonth: 2, termMonths: 24 });
    const out = aiProposalToDomain(ai, SUMMARY);
    expect(out.costDrivers[2].rule.startValue).toBeCloseTo(0.55, 12);
    expect(out.debtItems[0].annualInterestRate).toBeCloseTo(0.09, 12);
    expect(out.filledGaps).toHaveLength(3);
    expect(out.followUpQuestions).toEqual(["What payment terms will wholesale customers get?"]);
  });

  it("rejects out-of-range values with a ZodError", () => {
    const ai = b2bProposal();
    ai.capexItems[0].purchaseMonth = 70;
    expect(() => aiProposalToDomain(ai, SUMMARY)).toThrow(ZodError);
    const ai2 = b2bProposal();
    ai2.revenueDrivers[0].monthlyAmount = [{ fromMonth: 0, value: 1e6, growthPct: -150, basis: "monthly" }];
    expect(() => aiProposalToDomain(ai2, SUMMARY)).toThrow(ZodError);
  });
});
