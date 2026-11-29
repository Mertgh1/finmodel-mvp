import { SHEETS } from "../cellRegistry";
import { byId, ruleId, subtitle, unitName, type ExportContext } from "../context";
import { DIRECT_COST_LABELS, REVENUE_FIELD_LABELS } from "../labels";
import { blank, formula, line, rowTotal, section, subheader, sumOf, type CellSpec, type Row, type SheetPlan } from "../layout";
import { driverKey } from "./driversSheet";
import { configRef, inputKey } from "./inputsSheet";

const S = SHEETS.revenue;

export const revenueKey = {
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

/** Each driver: units → revenue → each direct cost → gross profit, all live formulas. */
export function revenueSheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const flow = (key: string, label: string, values: number[], month: (m: number) => CellSpec, extra: Partial<Parameters<typeof line>[0]> = {}) =>
    line({ key, label, fmt: "currency", indent: 1, basis: rowTotal(values), month, ...extra });
  const rows: Row[] = [];

  for (const d of ctx.revenue) {
    const l = byId(calc.schedules.revenue.byDriver, d.id);
    const K = revenueKey;
    const drv = (field: "price" | "volume" | "amount", m: number) => ref(driverKey(ruleId.revenue(d, field)), m);
    const hasUnits = d.type !== "monthly_direct";
    rows.push(subheader(d.name, `${unitName(ctx, d.unitId)} · ${d.offering === "service" ? "Service" : "Product"} · ${REVENUE_FIELD_LABELS[d.type].typeLabel}`));
    if (hasUnits) {
      rows.push(flow(K.units(d.id), d.type === "recurring_mrr" ? "Active customers" : "Units / sessions sold", l.units,
        (m) => formula(drv("volume", m), l.units[m]), { fmt: "number" }));
    }
    rows.push(flow(K.revenue(d.id), "Revenue", l.revenue,
      (m) => formula(hasUnits ? `${drv("price", m)}*${ref(K.units(d.id), m)}` : drv("amount", m), l.revenue[m])));

    for (const c of d.directCosts) {
      const cost = byId(l.directCosts, c.id).cost;
      const rate = (m: number) => ref(driverKey(ruleId.direct(d, c)), m);
      const units = (m: number) => (hasUnits ? ref(K.units(d.id), m) : "0");
      const f = (m: number) => {
        switch (c.kind) {
          case "per_unit": return `${rate(m)}*${units(m)}`;
          case "percent_of_revenue": return `${rate(m)}*${ref(K.revenue(d.id), m)}`;
          case "labor": return `${rate(m)}*${units(m)}*${configRef(ctx, inputKey.minutes(d.id, c.id), S)}/60`;
          case "fixed_monthly": return rate(m);
        }
      };
      rows.push(flow(K.direct(d.id, c.id), `− ${c.name} (${DIRECT_COST_LABELS[c.kind].label.toLowerCase()})`, cost,
        (m) => formula(f(m), cost[m]), { indent: 2 }));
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
    flow(revenueKey.totalRevenue, "Total revenue", rs.total, (m) => sumOf(all(revenueKey.revenue, m), rs.total[m]), { emphasis: "major", indent: 0 }),
    flow(revenueKey.totalUnits, "Units / customers (memo)", rs.unitsSold,
      (m) => sumOf(ctx.revenue.filter((d) => d.type !== "monthly_direct").map((d) => ref(revenueKey.units(d.id), m)), rs.unitsSold[m]),
      { fmt: "number", italic: true }),
    flow(revenueKey.totalDirect, "Total direct costs", rs.directCosts, (m) => sumOf(all(revenueKey.directTotal, m), rs.directCosts[m]),
      { emphasis: "subtotal", indent: 0 }),
    flow(revenueKey.totalGrossProfit, "Gross profit from drivers", rs.total.map((v, m) => v - rs.directCosts[m]),
      (m) => formula(`${ref(revenueKey.totalRevenue, m)}-${ref(revenueKey.totalDirect, m)}`, rs.total[m] - rs.directCosts[m]),
      { emphasis: "major", indent: 0 }),
  );

  return {
    name: S,
    title: "Revenue & direct costs by driver",
    subtitle: subtitle(ctx.state, "Prices, volumes and cost rates come from Drivers"),
    layout: "monthly",
    headers: ["Total"],
    rows,
  };
}
