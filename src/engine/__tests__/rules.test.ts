import { describe, expect, it } from "vitest";
import type { Rule } from "@/types/model";
import { evaluateRule, flatRule, growthRule, ruleContext, setOverride } from "../rules";

const ctx = ruleContext("2027-01", 36);
const run = (rule: Rule) => evaluateRule(rule, ctx);

describe("rules", () => {
  it("is zero before the start month and flat without growth", () => {
    const s = run(flatRule(500, 3));
    expect(s.slice(0, 3)).toEqual([0, 0, 0]);
    expect(s.slice(3).every((v) => v === 500)).toBe(true);
  });

  it("compounds monthly growth from the start", () => {
    const s = run(growthRule(100, 10, "monthly", 2));
    expect(s[2]).toBe(100);
    expect(s[3]).toBeCloseTo(110, 9);
    expect(s[4]).toBeCloseTo(121, 9);
  });

  it("annual_step raises once per anniversary (rent escalation)", () => {
    const s = run(growthRule(10_000, 4, "annual_step", 1)); // lease from Month 2
    expect(s[1]).toBe(10_000);
    expect(s[12]).toBe(10_000); // still year 1 of the lease
    expect(s[13]).toBeCloseTo(10_400, 9); // first anniversary
    expect(s[24]).toBeCloseTo(10_400, 9);
    expect(s[25]).toBeCloseTo(10_816, 9);
  });

  it("annual_smooth spreads a yearly rate across months", () => {
    const s = run(growthRule(1000, 12, "annual_smooth"));
    expect(s[12]).toBeCloseTo(1120, 6);
    expect(s[6]).toBeGreaterThan(1000);
    expect(s[6]).toBeLessThan(1120);
  });

  it("switches growth phases and can jump to a new level", () => {
    const rule: Rule = {
      ...flatRule(100),
      phases: [
        { fromMonth: 0, growthPct: 10, basis: "monthly", resetValue: null },
        { fromMonth: 6, growthPct: 0, basis: "monthly", resetValue: null },
        { fromMonth: 12, growthPct: 1, basis: "monthly", resetValue: 300 },
      ],
    };
    const s = run(rule);
    expect(s[5]).toBeCloseTo(100 * 1.1 ** 5, 9);
    expect(s[11]).toBeCloseTo(100 * 1.1 ** 5, 9); // flat phase
    expect(s[12]).toBe(300); // new level
    expect(s[13]).toBeCloseTo(303, 9);
  });

  it("applies seasonality by calendar month, ends on time, and honours overrides", () => {
    const seasonal: Rule = { ...flatRule(100), seasonality: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2], endMonth: 23 };
    const s = run(setOverride(seasonal, 3, 999));
    expect(s[11]).toBe(200); // December of year 1
    expect(s[10]).toBe(100);
    expect(s[3]).toBe(999);
    expect(s[23]).toBe(200);
    expect(s[24]).toBe(0); // ended
    expect(run(setOverride(setOverride(seasonal, 3, 999), 3, null))[3]).toBe(100);
  });

  it("follows the horizon length", () => {
    expect(evaluateRule(flatRule(1), ruleContext("2027-01", 60))).toHaveLength(60);
  });
});
