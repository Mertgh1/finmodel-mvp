import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { evaluateRule, ruleContext } from "@/engine/rules";
import { aiProposalToDomain, curveToRule } from "../expand";
import { b2bProposal, SUMMARY } from "./fixtures";

const ctx = ruleContext("2027-01", 36);

describe("curveToRule", () => {
  it("turns segments into a start, growth and later phases", () => {
    const s = evaluateRule(curveToRule([
      { fromMonth: 5, value: 100, growthPct: 10, basis: "monthly" },
      { fromMonth: 10, value: 500, growthPct: 0, basis: "monthly" },
      { fromMonth: 20, value: null, growthPct: 2, basis: "monthly" },
    ]), ctx);
    expect(s.slice(0, 5)).toEqual([0, 0, 0, 0, 0]);
    expect(s[5]).toBe(100);
    expect(s[6]).toBeCloseTo(110, 9);
    expect(s[10]).toBe(500);
    expect(s[20]).toBeCloseTo(510, 9);
  });
  it("is all zero for an empty curve", () => {
    expect(evaluateRule(curveToRule([]), ctx)).toEqual(Array(36).fill(0));
  });
});

describe("aiProposalToDomain", () => {
  const p = aiProposalToDomain(b2bProposal(), SUMMARY);

  it("matches existing units by name and creates new ones", () => {
    expect(p.businessUnits.map((u) => u.name)).toEqual(["Wholesale"]);
    const wholesale = p.businessUnits[0].id;
    expect(p.revenueDrivers[0].deployments[0].unitId).toBe(wholesale);
    expect(p.revenueDrivers[1].deployments[0].unitId).toBe("bu-store"); // "Flagship store" already exists
    expect(p.payroll[0].unitId).toBe(wholesale);
    expect(p.assets[0].unitId).toBe(wholesale);
  });

  it("builds service drivers with labor and maintenance direct costs", () => {
    const laser = p.revenueDrivers[1];
    expect(laser.offering).toBe("service");
    expect(laser.directCosts.map((c) => [c.kind, c.minutesPerUnit])).toEqual([["labor", 45], ["fixed_monthly", 0]]);
    expect(evaluateRule(p.revenueDrivers[0].amount, ctx)[5]).toBe(40_000);
  });

  it("keeps existing ids for updates; assets keep their depreciation method", () => {
    expect(p.costDrivers[1].id).toBe("cost-store-rent");
    expect(p.assets[0]).toMatchObject({ method: "declining_balance", decliningRatePct: 30, salvageValue: 3_000 });
    expect(p.followUpQuestions).toHaveLength(1);
  });

  it("fixes percent-vs-decimal slips and discloses them", () => {
    const ai = b2bProposal();
    ai.revenueDrivers[0].directCosts[0].curve = [{ fromMonth: 5, value: 55, growthPct: 0, basis: "monthly" }];
    ai.debtItems.push({ targetId: null, name: "Loan", principal: 1e5, annualInterestRate: 9, startMonth: 2, termMonths: 24 });
    const out = aiProposalToDomain(ai, SUMMARY);
    expect(out.revenueDrivers[0].directCosts[0].rule.startValue).toBeCloseTo(0.55, 12);
    expect(out.debtItems[0].annualInterestRate).toBeCloseTo(0.09, 12);
    expect(out.filledGaps).toHaveLength(3);
  });

  it("rejects out-of-range values with a ZodError", () => {
    const ai = b2bProposal();
    ai.assets[0].purchaseMonth = 70;
    expect(() => aiProposalToDomain(ai, SUMMARY)).toThrow(ZodError);
  });
});
