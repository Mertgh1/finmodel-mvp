import { BASIS_COL, colLetter, SHEETS, type SheetName } from "../cellRegistry";
import { subtitle, unitName, type ExportContext } from "../context";
import { ALLOCATION_OPTIONS, CATEGORY_LABELS, METHOD_OPTIONS } from "../labels";
import { blank, columnsRow, input, line, section, text, type CellSpec, type Row, type SheetPlan } from "../layout";
import type { NumberFormat } from "../styles";
import { deploymentRows, rampRows } from "./rampInputs";
import { ruleTableRows } from "./ruleInputs";

const S = SHEETS.inputs;

/** Registry keys for global settings (value in column B). */
export const CONFIG_KEYS = {
  startDate: "cfg.startDate",
  taxRate: "cfg.taxRate",
  dso: "cfg.dso",
  dpo: "cfg.dpo",
  initialCash: "cfg.initialCash",
  minCash: "cfg.minCash",
  allocation: "cfg.allocation",
} as const;

export const inputKey = {
  minutes: (driverId: string, costId: string) => `in.min.${driverId}.${costId}`,
  payroll: (id: string) => `in.pay.${id}`,
  asset: (id: string) => `in.asset.${id}`,
  debt: (id: string) => `in.debt.${id}`,
};

/** Column of each field in the roster / register / facility tables. */
export const PAY_COL = { salary: colLetter(1), raise: colLetter(2), employer: colLetter(3) };
export const ASSET_COL = {
  cost: colLetter(1), month: colLetter(2), life: colLetter(3), method: colLetter(4), rate: colLetter(5), salvage: colLetter(6),
};
export const DEBT_COL = { principal: colLetter(1), rate: colLetter(2), start: colLetter(3), term: colLetter(4) };

/** Absolute reference to a table cell on Inputs. */
export const inputRef = (ctx: ExportContext, key: string, col: string, from: SheetName) => ctx.reg.cell(key, col, from, true);
export const configRef = (ctx: ExportContext, key: string, from: SheetName) => ctx.reg.cell(key, BASIS_COL, from, true);

type Col = (row: number) => CellSpec | undefined;
const val = (v: number | string | Date | null, fmt: NumberFormat, options?: string[]): Col => () => input(v, { fmt, options });
const note = (s: string): Col => () => text(s);

export function inputsSheet(ctx: ExportContext): SheetPlan {
  const { config } = ctx.state;
  const [y, mo] = config.startDate.split("-").map(Number);
  const setting = (key: string | undefined, label: string, value: number | string | Date, fmt: NumberFormat, hint: string, options?: string[]) =>
    line({ key, label, fmt, indent: 1, columns: [val(value, fmt, options), note(hint)] });
  const none = (what: string): Row => line({ label: `No ${what}`, fmt: "text", italic: true, indent: 1 });

  const rows: Row[] = [
    section("GENERAL SETTINGS"),
    columnsRow(["Value", "Notes"]),
    setting(CONFIG_KEYS.startDate, "Model start month", new Date(Date.UTC(y, mo - 1, 1)), "date", "Drives every date header"),
    setting(undefined, "Currency", config.currency, "text", "Label only"),
    setting(CONFIG_KEYS.taxRate, "Corporate tax rate", config.corporateTaxRate, "percent", "Charged only in months with a profit before tax"),
    setting(CONFIG_KEYS.dso, "Customer payment days (DSO)", config.dsoDays, "number", "Receivables = revenue × DSO / 30"),
    setting(CONFIG_KEYS.dpo, "Supplier payment days (DPO)", config.dpoDays, "number", "Payables = purchases × DPO / 30"),
    setting(CONFIG_KEYS.initialCash, "Opening cash (paid-in capital)", config.initialCash, "currency", "Cash in the bank on day one"),
    setting(CONFIG_KEYS.minCash, "Minimum cash buffer", config.minCashBuffer, "currency", "Cash_Flow flags months below this"),
    setting(CONFIG_KEYS.allocation, "Central cost allocation", ALLOCATION_OPTIONS[config.allocation], "text",
      "Revenue share = central costs spread over units by revenue", Object.values(ALLOCATION_OPTIONS)),
    blank(),
    section("WHERE EACH REVENUE DRIVER IS SOLD — opening month and size by business unit"),
    ...deploymentRows(ctx),
    blank(),
    section("RAMP-UP PROFILES — new openings grow from a starting level to maturity"),
    ...rampRows(ctx),
    blank(),
    section("GROWTH RULES — prices, custom volumes, direct costs, general costs and headcount"),
    ...ruleTableRows(ctx),
    blank(),
    section("SERVICE LABOUR TIME"),
    columnsRow(["Minutes / unit", "Notes"]),
  ];

  const labour = ctx.revenue.flatMap((d) => d.directCosts.filter((c) => c.kind === "labor").map((c) => ({ d, c })));
  if (labour.length === 0) rows.push(none("labour-based direct costs"));
  for (const { d, c } of labour) {
    rows.push(line({ key: inputKey.minutes(d.id, c.id), label: `${d.name} — ${c.name}`, fmt: "number", indent: 1,
      columns: [val(c.minutesPerUnit, "number"), note("Cost = hourly rate × units × minutes / 60")] }));
  }

  rows.push(blank(), section("PAYROLL ROSTER"),
    columnsRow(["Salary / month", "Raise / year", "Employer cost", "Business unit", "Category"]));
  if (ctx.payroll.length === 0) rows.push(none("roles"));
  for (const p of ctx.payroll) {
    rows.push(line({ key: inputKey.payroll(p.id), label: p.title, fmt: "currency", indent: 1, columns: [
      val(p.monthlySalary, "currency"), val(p.annualRaisePct / 100, "percent"), val(p.employerCostPct / 100, "percent"),
      note(unitName(ctx, p.unitId)), note(CATEGORY_LABELS[p.category]),
    ] }));
  }

  rows.push(blank(), section("ASSET REGISTER"),
    columnsRow(["Cost", "Purchase M#", "Life (months)", "Method", "DB rate / yr", "Salvage value", "Business unit", "Category"]));
  if (ctx.assets.length === 0) rows.push(none("assets"));
  for (const a of ctx.assets) {
    rows.push(line({ key: inputKey.asset(a.id), label: a.name, fmt: "currency", indent: 1, columns: [
      val(a.cost, "currency"), val(a.purchaseMonth + 1, "integer"), val(a.usefulLifeMonths, "integer"),
      val(METHOD_OPTIONS[a.method], "text", Object.values(METHOD_OPTIONS)), val(a.decliningRatePct / 100, "percent"),
      val(a.salvageValue, "currency"), note(unitName(ctx, a.unitId)), note(a.category || "—"),
    ] }));
  }

  rows.push(blank(), section("LOANS"), columnsRow(["Principal", "Interest / yr", "Draw M#", "Term (months)"]));
  if (ctx.debt.length === 0) rows.push(none("loans"));
  for (const d of ctx.debt) {
    rows.push(line({ key: inputKey.debt(d.id), label: d.name, fmt: "currency", indent: 1, columns: [
      val(d.principal, "currency"), val(d.annualInterestRate, "percent"), val(d.startMonth + 1, "integer"), val(d.termMonths, "integer"),
    ] }));
  }

  rows.push(blank(), section("BUSINESS UNITS"), columnsRow(["Role"]));
  for (const u of ctx.units) rows.push(line({ label: u.name, fmt: "text", indent: 1, columns: [note(u.central ? "Central / shared costs" : "Operating unit")] }));

  return {
    name: S,
    title: "Inputs",
    subtitle: subtitle(ctx.state, "Blue cells on yellow are inputs — change any of them and the whole model recalculates"),
    layout: "table",
    headers: [],
    rows,
  };
}
