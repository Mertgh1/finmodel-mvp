import { GRID, monthCol, SHEETS } from "../cellRegistry";
import { byId, ruleId, subtitle, unitName, type ExportContext } from "../context";
import { CATEGORIES, CATEGORY_LABELS } from "../labels";
import { blank, formula, line, rowTotal, section, subheader, sumExpr, sumOf, type CellSpec, type Row, type SheetPlan } from "../layout";
import type { CostCategory } from "@/types/model";
import { driverKey } from "./driversSheet";
import { inputKey, inputRef, PAY_COL } from "./inputsSheet";
import { revenueKey } from "./revenueSheet";

const S = SHEETS.costs;

export const costKey = {
  headcount: (id: string) => `cp.hc.${id}`,
  salary: (id: string) => `cp.salary.${id}`,
  salaries: (id: string) => `cp.salaries.${id}`,
  employer: (id: string) => `cp.employer.${id}`,
  role: (id: string) => `cp.role.${id}`,
  cost: (id: string) => `cp.cost.${id}`,
  general: (c: CostCategory) => `cp.general.${c}`,
  payroll: (c: CostCategory) => `cp.payroll.${c}`,
  category: (c: CostCategory) => `cp.total.${c}`,
  totalHeadcount: "cp.totalHeadcount",
  totalPayroll: "cp.totalPayroll",
  purchases: "cp.purchases",
  cogs: "cp.cogs",
  totalOpex: "cp.totalOpex",
};

export function costsSheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const flow = (key: string, label: string, values: number[], month: (m: number) => CellSpec, extra: Partial<Parameters<typeof line>[0]> = {}) =>
    line({ key, label, fmt: "currency", indent: 1, basis: rowTotal(values), month, ...extra });
  const K = costKey;
  const pay = calc.schedules.payroll;
  const cs = calc.schedules.costs;

  const rows: Row[] = [section("PAYROLL")];
  for (const p of ctx.payroll) {
    const l = byId(pay.byRole, p.id);
    const salary = byId(calc.inputs.payroll, p.id).salary;
    const P = (col: string) => inputRef(ctx, inputKey.payroll(p.id), col, S);
    rows.push(
      subheader(p.title, `${unitName(ctx, p.unitId)} · ${CATEGORY_LABELS[p.category]}`),
      line({ key: K.headcount(p.id), label: "Headcount", fmt: "headcount", indent: 1,
        month: (m) => formula(ref(driverKey(ruleId.headcount(p)), m), l.headcount[m]) }),
      line({ key: K.salary(p.id), label: "Salary per person (raise each 12 months)", fmt: "currency", indent: 1, italic: true,
        month: (m) => formula(`${P(PAY_COL.salary)}*(1+${P(PAY_COL.raise)})^INT((${monthCol(m)}$${GRID.monthNumberRow}-1)/12)`, salary[m]) }),
      flow(K.salaries(p.id), "Salaries", l.salaries, (m) => formula(`${ref(K.headcount(p.id), m)}*${ref(K.salary(p.id), m)}`, l.salaries[m])),
      flow(K.employer(p.id), "Employer costs & benefits", l.employerCosts,
        (m) => formula(`${ref(K.salaries(p.id), m)}*${P(PAY_COL.employer)}`, l.employerCosts[m])),
      flow(K.role(p.id), "Total cost", l.cost, (m) => formula(`${ref(K.salaries(p.id), m)}+${ref(K.employer(p.id), m)}`, l.cost[m]),
        { emphasis: "subtotal" }),
    );
  }
  if (ctx.payroll.length === 0) rows.push(line({ label: "No enabled roles", fmt: "text", italic: true }));
  rows.push(
    blank(),
    line({ key: K.totalHeadcount, label: "Total headcount", fmt: "headcount",
      month: (m) => sumOf(ctx.payroll.map((p) => ref(K.headcount(p.id), m)), pay.headcount[m]) }),
    flow(K.totalPayroll, "Total payroll cost", pay.total, (m) => sumOf(ctx.payroll.map((p) => ref(K.role(p.id), m)), pay.total[m]),
      { emphasis: "major", indent: 0 }),
    blank(),
    section("GENERAL COSTS BY COST CENTER"),
  );

  for (const c of ctx.costs) {
    const values = byId(cs.byDriver, c.id).cost;
    const rate = (m: number) => ref(driverKey(ruleId.cost(c)), m);
    const base = (m: number) => c.revenueScope === "company"
      ? ref(revenueKey.totalRevenue, m)
      : sumExpr(ctx.revenue.flatMap((d) => d.deployments.filter((x) => x.unitId === c.unitId).map((x) => ref(revenueKey.depRevenue(d.id, x.unitId), m))));
    const how = c.type === "fixed_monthly" ? "fixed" : `% of ${c.revenueScope === "company" ? "company" : "unit"} revenue`;
    rows.push(flow(K.cost(c.id), `${c.name} · ${unitName(ctx, c.unitId)} · ${CATEGORY_LABELS[c.category]} (${how})`, values,
      (m) => formula(c.type === "fixed_monthly" ? rate(m) : `${rate(m)}*${base(m)}`, values[m])));
  }
  if (ctx.costs.length === 0) rows.push(line({ label: "No enabled general costs", fmt: "text", italic: true }));

  rows.push(blank(), section("TOTALS BY CATEGORY"));
  const general = (cat: CostCategory) => cs.byDriver.filter((l) => l.category === cat).map((l) => l.cost)
    .reduce((a, v) => a.map((x, m) => x + v[m]), new Array<number>(ctx.months).fill(0));
  const opexTotals: Record<string, number[]> = { opex_rnd: cs.opexRnd, opex_sm: cs.opexSm, opex_ga: cs.opexGa };
  for (const cat of CATEGORIES) {
    const g = general(cat);
    const p = pay.byCategory[cat];
    rows.push(
      subheader(CATEGORY_LABELS[cat]),
      flow(K.general(cat), "General costs", g, (m) => sumOf(ctx.costs.filter((c) => c.category === cat).map((c) => ref(K.cost(c.id), m)), g[m])),
      flow(K.payroll(cat), "Payroll", p, (m) => sumOf(ctx.payroll.filter((r) => r.category === cat).map((r) => ref(K.role(r.id), m)), p[m])),
    );
    if (cat !== "cogs") {
      rows.push(flow(K.category(cat), `Total ${CATEGORY_LABELS[cat]}`, opexTotals[cat],
        (m) => formula(`${ref(K.general(cat), m)}+${ref(K.payroll(cat), m)}`, opexTotals[cat][m]), { emphasis: "subtotal" }));
    }
  }
  rows.push(
    blank(),
    flow(K.purchases, "Purchases (direct costs + general cost of sales)", cs.purchases,
      (m) => formula(`${ref(revenueKey.totalDirect, m)}+${ref(K.general("cogs"), m)}`, cs.purchases[m]), { indent: 0 }),
    flow(K.cogs, "Total cost of sales (purchases + cost-of-sales payroll)", cs.cogs,
      (m) => formula(`${ref(K.purchases, m)}+${ref(K.payroll("cogs"), m)}`, cs.cogs[m]), { indent: 0, emphasis: "subtotal" }),
    flow(K.totalOpex, "Total operating expenses", cs.totalOpex,
      (m) => sumOf(CATEGORIES.filter((c) => c !== "cogs").map((c) => ref(K.category(c), m)), cs.totalOpex[m]), { indent: 0, emphasis: "major" }),
  );

  return {
    name: S,
    title: "Payroll & general costs",
    subtitle: subtitle(ctx.state, "Salaries, raises and employer costs come from the payroll roster on Inputs"),
    layout: "monthly",
    headers: ["Total"],
    rows,
  };
}
