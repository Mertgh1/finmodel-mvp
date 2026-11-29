import type { CostCategory, MonthlySeries, ResolvedPayroll } from "@/types/model";
import { mul, scale, sumAll, zeros } from "./series";

export interface PayrollLine {
  id: string;
  title: string;
  enabled: boolean;
  unitId: string;
  category: CostCategory;
  headcount: MonthlySeries;
  /** Salaries: headcount × salary per person. */
  salaries: MonthlySeries;
  /** Employer charges and benefits on top of salaries. */
  employerCosts: MonthlySeries;
  /** Salaries + employer costs. */
  cost: MonthlySeries;
}

export interface PayrollSchedule {
  byRole: PayrollLine[];
  headcount: MonthlySeries;
  total: MonthlySeries;
  byCategory: Record<CostCategory, MonthlySeries>;
}

export function buildPayrollSchedule(roles: ResolvedPayroll[], months: number): PayrollSchedule {
  const byRole = roles.map((r): PayrollLine => {
    const headcount = r.enabled ? [...r.headcount] : zeros(months);
    const salaries = mul(headcount, r.salary);
    const employerCosts = scale(salaries, r.employerCostPct / 100);
    return {
      id: r.id, title: r.title, enabled: r.enabled, unitId: r.unitId, category: r.category,
      headcount, salaries, employerCosts, cost: sumAll([salaries, employerCosts], months),
    };
  });
  const cat = (c: CostCategory) => sumAll(byRole.filter((l) => l.category === c).map((l) => l.cost), months);
  return {
    byRole,
    headcount: sumAll(byRole.map((l) => l.headcount), months),
    total: sumAll(byRole.map((l) => l.cost), months),
    byCategory: { cogs: cat("cogs"), opex_rnd: cat("opex_rnd"), opex_sm: cat("opex_sm"), opex_ga: cat("opex_ga") },
  };
}
