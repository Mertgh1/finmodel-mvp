import { describe, expect, it } from "vitest";
import { maxAbs } from "@/engine/annualSummary";
import { calculateModel } from "@/engine/calculateModel";
import { buildUnitPnl } from "@/engine/unitPnl";
import { CENTRAL_UNIT, type SetupAnswers } from "../answers";
import { buildModelFromAnswers } from "../buildModel";
import { emptyAnswers, newAssetAnswer, newDirectCostAnswer, newLoanAnswer, newRoleAnswer, newStreamAnswer } from "../defaults";

function answers(): SetupAnswers {
  const a = emptyAnswers(new Date(2026, 10, 15)); // → starts 2026-12
  a.businessName = "Glow Clinic";
  a.horizonYears = 4;
  a.units = [{ id: "u-clinic", name: "Clinic" }, { id: "u-shop", name: "Retail shop" }];
  a.streams = [
    { ...newStreamAnswer("u-clinic", "service"), id: "s-laser", name: "Laser hair removal", price: 120, mature: 200, startPct: 40, monthsToMature: 12,
      openings: [{ unitId: "u-clinic", openMonth: 0, scalePct: 100 }, { unitId: "u-shop", openMonth: 12, scalePct: 50 }],
      directCosts: [
        { ...newDirectCostAnswer("labor"), id: "d-tech", name: "Technician time", value: 30, minutes: 45 },
        { ...newDirectCostAnswer("fixed_monthly"), id: "d-maint", name: "Machine maintenance", value: 600 },
      ] },
    { ...newStreamAnswer("u-shop", "product"), id: "s-cream", name: "Skincare products", mature: 300, price: 40,
      season: { onMonths: [10, 11], offMonths: [0], onPct: 30, offPct: 10 } },
    { ...newStreamAnswer("u-clinic", "service"), id: "s-member", name: "Membership", kind: "subscription",
      openings: [{ unitId: "u-clinic", openMonth: 5, scalePct: 100 }], mature: 50, price: 60, directCosts: [{ ...newDirectCostAnswer("percent_of_revenue"), id: "d-fee", value: 3 }] },
  ];
  a.costs = a.costs.map((c) => ({ ...c, unitId: c.unitId === "bu-main" ? "u-clinic" : c.unitId }));
  a.roles = [
    { ...newRoleAnswer(CENTRAL_UNIT.id, "Owner"), monthlySalary: 7_000 },
    { ...newRoleAnswer("u-clinic", "Receptionist"), headcount: 1, laterHeadcount: 2, laterMonth: 12, monthlySalary: 2_800 },
  ];
  a.assets = [{ ...newAssetAnswer("u-clinic"), name: "Laser machine", cost: 80_000, month: 1, lifeYears: 5, method: "declining_balance", ratePct: 35, salvage: 5_000 }];
  a.loans = [{ ...newLoanAnswer(), amount: 80_000, ratePct: 7.5, termYears: 2.5 }];
  return a;
}

describe("buildModelFromAnswers", () => {
  const model = buildModelFromAnswers(answers());
  const calc = calculateModel(model);

  it("carries the brief, settings and business units (plus central)", () => {
    expect(model.config).toMatchObject({ startDate: "2026-12", horizonYears: 4, allocation: "revenue_share" });
    expect(model.businessUnits.map((u) => [u.name, u.central])).toEqual([["Clinic", false], ["Retail shop", false], ["Central / HQ", true]]);
    expect(calc.months).toHaveLength(48);
  });

  it("builds service and product drivers with their direct costs", () => {
    const [laser, cream, member] = model.revenueDrivers;
    expect(laser).toMatchObject({ offering: "service", type: "unit_price_volume" });
    expect(laser.directCosts.map((c) => [c.kind, c.minutesPerUnit])).toEqual([["labor", 45], ["fixed_monthly", 0]]);
    expect(cream.offering).toBe("product");
    expect(cream.season).toEqual({ onMonths: [10, 11], offMonths: [0], onPct: 30, offPct: 10 });
    expect(laser.growthMode).toBe("ramp");
    expect(laser.deployments).toEqual([{ unitId: "u-clinic", openMonth: 0, scalePct: 100 }, { unitId: "u-shop", openMonth: 12, scalePct: 50 }]);
    expect(member.type).toBe("recurring_mrr");
    expect(member.directCosts[0].rule.startValue).toBeCloseTo(0.03, 12);
    const laserLine = calc.schedules.revenue.byDriver[0];
    expect(laserLine.units[0]).toBeCloseTo(200 * 0.4, 9); // opens at 40% of mature
    expect(laserLine.directCosts[0].cost[0]).toBeCloseTo(80 * (45 / 60) * 30, 6);
    expect(laserLine.directCosts[1].cost[0]).toBe(600);
    expect(laserLine.directCosts[1].cost[12]).toBe(1200); // maintenance in both units once the shop opens
    expect(laserLine.byUnit[1].units[12]).toBeCloseTo(200 * 0.4 * 0.5, 9);
  });

  it("builds payroll with a hiring step and assets with their method", () => {
    const rec = calc.schedules.payroll.byRole.find((r) => r.title === "Receptionist")!;
    expect([rec.headcount[11], rec.headcount[12]]).toEqual([1, 2]);
    expect(model.assets[0]).toMatchObject({ method: "declining_balance", decliningRatePct: 35, usefulLifeMonths: 60, salvageValue: 5_000 });
    expect(model.debtItems[0]).toMatchObject({ termMonths: 30, annualInterestRate: 0.075 });
  });

  it("produces a balanced model whose units add up", () => {
    expect(maxAbs(calc.balanceSheet.balanceCheck)).toBeLessThan(1e-6);
    const units = buildUnitPnl(calc).reduce((acc, u) => acc.map((v, m) => v + u.ebitda[m]), new Array(48).fill(0));
    expect(maxAbs(units.map((v, m) => v - calc.incomeStatement.ebitda[m]))).toBeLessThan(1e-6);
  });
});
