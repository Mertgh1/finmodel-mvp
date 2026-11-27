import { describeRule } from "@/lib/ruleText";
import type { Rule } from "@/types/model";
import { COST_LABELS, REVENUE_FIELD_LABELS } from "../labels";
import { blank, input, line, section, subheader, text, type Row, type SheetPlan } from "../layout";
import { byId, subtitle, type ExportContext } from "../context";
import { SHEETS } from "../cellRegistry";
import type { NumberFormat } from "../styles";

/** Registry keys for global config. Rows are fixed so formulas can cite Assumptions!$B$5 etc. */
export const CONFIG_KEYS = {
  taxRate: "cfg.taxRate", // B5
  dso: "cfg.dso", // B6
  dpo: "cfg.dpo", // B7
  initialCash: "cfg.initialCash", // B8
  startDate: "cfg.startDate", // B9
} as const;

export const assumptionKey = {
  revenue: (id: string, field: "pricePerUnit" | "volume" | "monthlyAmount") => `a.rev.${id}.${field}`,
  cost: (id: string) => `a.cost.${id}`,
  capex: (id: string, field: "amount" | "month" | "life") => `a.capex.${id}.${field}`,
  debt: (id: string, field: "principal" | "rate" | "start" | "term") => `a.debt.${id}.${field}`,
};

const COST_FMT: Record<string, NumberFormat> = {
  fixed_monthly: "currency",
  percent_of_revenue: "percent",
  per_unit_sold: "currency2",
};

const RULE_FIELD = { pricePerUnit: "price", volume: "volume", monthlyAmount: "amount" } as const;
const numberText = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** "From M4: 54,000 · +7%/mo" (percent inputs shown as 42%). */
const ruleText = (rule: Rule, fmt: NumberFormat) =>
  describeRule(rule, (v) => (fmt === "percent" ? `${numberText.format(v * 100)}%` : numberText.format(v)));

/**
 * Inputs: every rule's monthly values (blue), with the rule itself written out in column B
 * so the reader can see how each row was generated.
 */
export function assumptionsSheet(ctx: ExportContext): SheetPlan {
  const { config } = ctx.state;
  const [y, mo] = config.startDate.split("-").map(Number);
  const scalar = (key: string, label: string, value: number | Date | string, fmt: NumberFormat, note?: string) =>
    line({ key, label, fmt, basis: () => input(value), note });

  const rows: Row[] = [
    scalar(CONFIG_KEYS.taxRate, "Corporate Tax Rate", config.corporateTaxRate, "percent", "Applied only when EBT > 0"),
    scalar(CONFIG_KEYS.dso, "DSO (days)", config.dsoDays, "number", "AR = Revenue × DSO / 30"),
    scalar(CONFIG_KEYS.dpo, "DPO (days)", config.dpoDays, "number", "AP = COGS × DPO / 30"),
    scalar(CONFIG_KEYS.initialCash, "Initial Cash (Paid-In Capital)", config.initialCash, "currency"),
    scalar(CONFIG_KEYS.startDate, "Model Start Date", new Date(Date.UTC(y, mo - 1, 1)), "date", "Drives every MMM-YY header"),
    line({ label: "Currency", fmt: "text", basis: () => input(config.currency) }),
    blank(),
    section("REVENUE DRIVERS"),
  ];

  if (ctx.revenue.length === 0) rows.push(line({ label: "No enabled revenue drivers", fmt: "text", italic: true }));
  for (const d of ctx.revenue) {
    const resolved = byId(ctx.calc.inputs.revenueDrivers, d.id);
    rows.push(subheader(d.name, REVENUE_FIELD_LABELS[d.type].typeLabel));
    for (const f of REVENUE_FIELD_LABELS[d.type].fields) {
      rows.push(line({
        key: assumptionKey.revenue(d.id, f.field),
        label: `${f.label} (${f.unit})`,
        indent: 1,
        fmt: f.fmt,
        basis: () => text(ruleText(d[RULE_FIELD[f.field]], f.fmt)),
        month: (m) => input(resolved[f.field][m]),
      }));
    }
  }

  rows.push(blank(), section("COST DRIVERS"));
  if (ctx.costs.length === 0) rows.push(line({ label: "No enabled cost drivers", fmt: "text", italic: true }));
  for (const d of ctx.costs) {
    const resolved = byId(ctx.calc.inputs.costDrivers, d.id);
    const links = d.type === "fixed_monthly" ? "" : ` of ${linkedNames(ctx, d.linkedStreamIds)}`;
    rows.push(line({
      key: assumptionKey.cost(d.id),
      label: `${d.name} (${COST_LABELS.category[d.category]} · ${COST_LABELS.type[d.type]}${links})`,
      indent: 1,
      fmt: COST_FMT[d.type],
      basis: () => text(ruleText(d.rule, COST_FMT[d.type])),
      month: (m) => input(resolved.monthlyInputs[m]),
    }));
  }

  rows.push(blank(), section("CAPEX ITEMS"));
  if (ctx.capex.length === 0) rows.push(line({ label: "No enabled CapEx items", fmt: "text", italic: true }));
  for (const c of ctx.capex) {
    rows.push(
      subheader(c.name),
      scalar(assumptionKey.capex(c.id, "amount"), "Purchase Amount", c.amount, "currency"),
      scalar(assumptionKey.capex(c.id, "month"), "Purchase Month #", c.purchaseMonth + 1, "integer", "1 = first model month"),
      scalar(assumptionKey.capex(c.id, "life"), "Useful Life (months)", c.usefulLifeMonths, "integer", "Straight-line from the following month"),
    );
  }

  rows.push(blank(), section("DEBT FACILITIES"));
  if (ctx.debt.length === 0) rows.push(line({ label: "No enabled debt facilities", fmt: "text", italic: true }));
  for (const d of ctx.debt) {
    rows.push(
      subheader(d.name),
      scalar(assumptionKey.debt(d.id, "principal"), "Principal", d.principal, "currency"),
      scalar(assumptionKey.debt(d.id, "rate"), "Annual Interest Rate", d.annualInterestRate, "percent", "Interest on beginning-of-month balance"),
      scalar(assumptionKey.debt(d.id, "start"), "Draw Month #", d.startMonth + 1, "integer", "1 = first model month"),
      scalar(assumptionKey.debt(d.id, "term"), "Term (months)", d.termMonths, "integer", "Equal principal repayments after the draw month"),
    );
  }

  return {
    name: SHEETS.assumptions,
    title: "Assumptions",
    subtitle: subtitle(ctx.state, "Change any blue input and every statement recalculates"),
    layout: "monthly",
    headers: ["Value / Basis"],
    rows,
  };
}

/** "Online Direct Sales + Flagship Store" or "all revenue". */
export function linkedNames(ctx: ExportContext, ids: string[]): string {
  const names = ctx.state.revenueDrivers.filter((d) => ids.includes(d.id)).map((d) => d.name);
  return names.length ? names.join(" + ") : "all revenue";
}
