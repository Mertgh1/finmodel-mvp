import { buildUnitPnl } from "@/engine/unitPnl";
import { SHEETS } from "../cellRegistry";
import { byId, subtitle, type ExportContext } from "../context";
import { ALLOCATION_OPTIONS } from "../labels";
import { blank, formula, line, roundCents, rowTotal, section, subheader, sumOf, type CellSpec, type Row, type SheetPlan } from "../layout";
import { costKey } from "./costsSheet";
import { CONFIG_KEYS, configRef } from "./inputsSheet";
import { incomeKey } from "./incomeStatementSheet";
import { revenueKey } from "./revenueSheet";

const S = SHEETS.units;
type Field = "revenue" | "direct" | "gp" | "general" | "payroll" | "contribution" | "allocated" | "ebitda";

export const unitKey = {
  field: (id: string, f: Field) => `bu.${id}.${f}`,
  centralCosts: "bu.centralCosts",
  operatingRevenue: "bu.operatingRevenue",
  total: "bu.total",
  check: "bu.check",
};

/** Business-unit P&L: own revenue, direct costs, costs and payroll, plus a share of central costs. */
export function unitPnlSheet(ctx: ExportContext): SheetPlan {
  const { reg } = ctx;
  const pnl = buildUnitPnl(ctx.calc);
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const flow = (key: string, label: string, values: number[], month: (m: number) => CellSpec, extra: Partial<Parameters<typeof line>[0]> = {}) =>
    line({ key, label, fmt: "currency", indent: 1, basis: rowTotal(values), month, ...extra });
  const K = unitKey;
  const months = ctx.months;
  const sumSeries = (list: number[][]) => list.reduce((a, v) => a.map((x, m) => x + v[m]), new Array<number>(months).fill(0));
  const inUnit = <T extends { unitId: string }>(list: T[], id: string) => list.filter((x) => x.unitId === id);
  const central = ctx.units.filter((u) => u.central);
  const operating = ctx.units.filter((u) => !u.central);
  const centralCosts = sumSeries(pnl.filter((u) => u.central).map((u) => u.generalCosts.map((g, m) => g + u.payroll[m])));
  const operatingRevenue = sumSeries(pnl.filter((u) => !u.central).map((u) => u.revenue));
  const revenueShare = `${configRef(ctx, CONFIG_KEYS.allocation, S)}="${ALLOCATION_OPTIONS.revenue_share}"`;

  const rows: Row[] = [
    section("CENTRAL COSTS TO ALLOCATE"),
    flow(K.centralCosts, "Central general costs + payroll", centralCosts, (m) => sumOf(
      central.flatMap((u) => [K.field(u.id, "general"), K.field(u.id, "payroll")]).map((k) => ref(k, m)), centralCosts[m])),
    flow(K.operatingRevenue, "Revenue of operating units", operatingRevenue,
      (m) => sumOf(operating.map((u) => ref(K.field(u.id, "revenue"), m)), operatingRevenue[m])),
    blank(),
  ];

  for (const u of ctx.units) {
    const p = byId(pnl, u.id);
    const k = (f: Field) => K.field(u.id, f);
    const sold = ctx.revenue.filter((d) => d.deployments.some((x) => x.unitId === u.id));
    rows.push(
      section(`${u.name.toUpperCase()}${u.central ? " (CENTRAL)" : ""}`),
      flow(k("revenue"), "Revenue", p.revenue, (m) => sumOf(sold.map((d) => ref(revenueKey.depRevenue(d.id, u.id), m)), p.revenue[m])),
      flow(k("direct"), "Direct costs", p.directCosts, (m) => sumOf(sold.map((d) => ref(revenueKey.depDirect(d.id, u.id), m)), p.directCosts[m])),
      flow(k("gp"), "Gross profit", p.grossProfit, (m) => formula(`${ref(k("revenue"), m)}-${ref(k("direct"), m)}`, p.grossProfit[m]),
        { emphasis: "subtotal" }),
      flow(k("general"), "General costs", p.generalCosts,
        (m) => sumOf(inUnit(ctx.costs, u.id).map((c) => ref(costKey.cost(c.id), m)), p.generalCosts[m])),
      flow(k("payroll"), "Payroll", p.payroll, (m) => sumOf(inUnit(ctx.payroll, u.id).map((r) => ref(costKey.role(r.id), m)), p.payroll[m])),
      flow(k("contribution"), "Contribution", p.contribution,
        (m) => formula(`${ref(k("gp"), m)}-${ref(k("general"), m)}-${ref(k("payroll"), m)}`, p.contribution[m]), { emphasis: "subtotal" }),
    );
    if (u.central) {
      rows.push(flow(k("ebitda"), "EBITDA (costs not allocated stay here)", p.ebitda, (m) => {
        const c = ref(K.centralCosts, m);
        const kept = `IF(${revenueShare},IF(${ref(K.operatingRevenue, m)}=0,${c},0),${c})`;
        return formula(`${ref(k("contribution"), m)}+${c}-${kept}`, p.ebitda[m]);
      }, { emphasis: "major" }));
    } else {
      rows.push(
        flow(k("allocated"), "Share of central costs", p.allocatedCentral, (m) => {
          const op = ref(K.operatingRevenue, m);
          return formula(`IF(${revenueShare},IF(${op}=0,0,${ref(K.centralCosts, m)}*${ref(k("revenue"), m)}/${op}),0)`, p.allocatedCentral[m]);
        }),
        flow(k("ebitda"), "EBITDA", p.ebitda, (m) => formula(`${ref(k("contribution"), m)}-${ref(k("allocated"), m)}`, p.ebitda[m]),
          { emphasis: "major" }),
      );
    }
    rows.push(blank());
  }

  const totalEbitda = sumSeries(pnl.map((u) => u.ebitda));
  const check = roundCents(totalEbitda.map((v, m) => v - ctx.calc.incomeStatement.ebitda[m]));
  rows.push(
    subheader("Reconciliation"),
    flow(K.total, "Sum of unit EBITDA", totalEbitda, (m) => sumOf(ctx.units.map((u) => ref(K.field(u.id, "ebitda"), m)), totalEbitda[m]),
      { emphasis: "major", indent: 0 }),
    line({ key: K.check, label: "Check vs Income_Statement EBITDA", fmt: "currency2", italic: true, check: true,
      basis: () => ({ text: "Must be 0 every month" }),
      month: (m) => formula(`ROUND(${ref(K.total, m)}-${ref(incomeKey.ebitda, m)},2)`, check[m]) }),
  );

  return {
    name: S,
    title: "P&L by business unit",
    subtitle: subtitle(ctx.state, "Central-cost allocation method is set on Inputs"),
    layout: "monthly",
    headers: [`${months / 12}-year total`],
    rows,
  };
}
