import { SHEETS } from "../cellRegistry";
import { byId, ruleId, subtitle, unitName, type ExportContext } from "../context";
import { DIRECT_COST_LABELS, REVENUE_FIELD_LABELS } from "../labels";
import { blank, formula, line, rowTotal, section, subheader, sumOf, type CellSpec, type Row, type SheetPlan } from "../layout";
import { driverKey } from "./driversSheet";
import { directTerm, openFlag, quantityFormula } from "./revenueFormulas";

/** Registry key of a driver's price row on Drivers. */
const driverPriceKey = (d: Parameters<typeof ruleId.revenue>[0]) => driverKey(ruleId.revenue(d, "price"));

const S = SHEETS.revenue;

export const revenueKey = {
  depQty: (id: string, unitId: string) => `rv.q.${id}.${unitId}`,
  depRevenue: (id: string, unitId: string) => `rv.r.${id}.${unitId}`,
  depDirect: (id: string, unitId: string) => `rv.d.${id}.${unitId}`,
  units: (id: string) => `rv.units.${id}`,
  revenue: (id: string) => `rv.rev.${id}`,
  direct: (id: string, costId: string) => `rv.dc.${id}.${costId}`,
  directTotal: (id: string) => `rv.dcTotal.${id}`,
  grossProfit: (id: string) => `rv.gp.${id}`,
  totalRevenue: "rv.totalRevenue",
  totalUnits: "rv.totalUnits",
  totalDirect: "rv.totalDirect",
  totalGrossProfit: "rv.totalGP",
};

/**
 * Each driver: for every unit selling it, its quantity (custom rule or ramp-up from opening),
 * revenue and direct costs; then the driver's totals by direct cost line.
 */
export function revenueSheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const flow = (key: string, label: string, values: number[], month: (m: number) => CellSpec, extra: Partial<Parameters<typeof line>[0]> = {}) =>
    line({ key, label, fmt: "currency", indent: 1, basis: rowTotal(values), month, ...extra });
  const K = revenueKey;
  const rows: Row[] = [];

  for (const d of ctx.revenue) {
    const l = byId(calc.schedules.revenue.byDriver, d.id);
    const hasUnits = d.type !== "monthly_direct";
    const what = d.type === "recurring_mrr" ? "Active customers" : "Units / sessions";
    const how = d.growthMode === "ramp" ? "ramp-up to maturity" : "custom rule";
    rows.push(subheader(d.name, `${d.offering === "service" ? "Service" : "Product"} · ${REVENUE_FIELD_LABELS[d.type].typeLabel} · ${how}`));

    d.deployments.forEach((x, i) => {
      const part = l.byUnit[i];
      const u = unitName(ctx, x.unitId);
      if (hasUnits) {
        rows.push(flow(K.depQty(d.id, x.unitId), `${what} — ${u}`, part.units,
          (m) => formula(quantityFormula(ctx, d, x, m), part.units[m]), { fmt: "number", indent: 2 }));
      }
      rows.push(flow(K.depRevenue(d.id, x.unitId), `Revenue — ${u}`, part.revenue, (m) => formula(hasUnits
        ? `${ref(driverPriceKey(d), m)}*${ref(K.depQty(d.id, x.unitId), m)}`
        : quantityFormula(ctx, d, x, m), part.revenue[m]), { indent: 2 }));
      rows.push(flow(K.depDirect(d.id, x.unitId), `Direct costs — ${u}`, part.directCost, (m) => {
        const units = hasUnits ? ref(K.depQty(d.id, x.unitId), m) : "0";
        const terms = d.directCosts.map((c) => directTerm(ctx, d, c, m, units, ref(K.depRevenue(d.id, x.unitId), m), openFlag(ctx, d, x, m)));
        return formula(terms.length ? terms.join("+") : "0", part.directCost[m]);
      }, { indent: 2, italic: true }));
    });

    const deps = (key: (id: string, unitId: string) => string, m: number) => d.deployments.map((x) => ref(key(d.id, x.unitId), m));
    if (hasUnits) {
      rows.push(flow(K.units(d.id), `${what} — all units`, l.units, (m) => sumOf(deps(K.depQty, m), l.units[m]), { fmt: "number" }));
    }
    rows.push(flow(K.revenue(d.id), "Revenue", l.revenue, (m) => sumOf(deps(K.depRevenue, m), l.revenue[m])));
    for (const c of d.directCosts) {
      const cost = byId(l.directCosts, c.id).cost;
      const open = (m: number) => `(${d.deployments.map((x) => openFlag(ctx, d, x, m)).join("+")})`;
      rows.push(flow(K.direct(d.id, c.id), `− ${c.name} (${DIRECT_COST_LABELS[c.kind].label.toLowerCase()})`, cost, (m) =>
        formula(directTerm(ctx, d, c, m, hasUnits ? ref(K.units(d.id), m) : "0", ref(K.revenue(d.id), m), open(m)), cost[m]), { indent: 2 }));
    }
    rows.push(
      flow(K.directTotal(d.id), "Total direct costs", l.directCostTotal,
        (m) => sumOf(d.directCosts.map((c) => ref(K.direct(d.id, c.id), m)), l.directCostTotal[m]), { emphasis: "subtotal" }),
      flow(K.grossProfit(d.id), "Gross profit", l.grossProfit,
        (m) => formula(`${ref(K.revenue(d.id), m)}-${ref(K.directTotal(d.id), m)}`, l.grossProfit[m]), { emphasis: "subtotal" }),
      blank(),
    );
  }
  if (ctx.revenue.length === 0) rows.push(line({ label: "No enabled revenue drivers", fmt: "text", italic: true }), blank());

  const rs = calc.schedules.revenue;
  const all = (key: (id: string) => string, m: number) => ctx.revenue.map((d) => ref(key(d.id), m));
  rows.push(
    section("ALL DRIVERS"),
    flow(K.totalRevenue, "Total revenue", rs.total, (m) => sumOf(all(K.revenue, m), rs.total[m]), { emphasis: "major", indent: 0 }),
    flow(K.totalUnits, "Units / customers (memo)", rs.unitsSold,
      (m) => sumOf(ctx.revenue.filter((d) => d.type !== "monthly_direct").map((d) => ref(K.units(d.id), m)), rs.unitsSold[m]),
      { fmt: "number", italic: true }),
    flow(K.totalDirect, "Total direct costs", rs.directCosts, (m) => sumOf(all(K.directTotal, m), rs.directCosts[m]),
      { emphasis: "subtotal", indent: 0 }),
    flow(K.totalGrossProfit, "Gross profit from drivers", rs.total.map((v, m) => v - rs.directCosts[m]),
      (m) => formula(`${ref(K.totalRevenue, m)}-${ref(K.totalDirect, m)}`, rs.total[m] - rs.directCosts[m]),
      { emphasis: "major", indent: 0 }),
  );

  return {
    name: S,
    title: "Revenue & direct costs by driver and unit",
    subtitle: subtitle(ctx.state, "Openings, sizes and ramp-ups come from Inputs; prices and cost rates from Drivers"),
    layout: "monthly",
    headers: ["Total"],
    rows,
  };
}
