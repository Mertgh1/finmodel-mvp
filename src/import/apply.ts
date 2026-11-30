import { flatRule } from "@/engine/rules";
import { newId } from "@/store/factories";
import { ModelStateSchema, type CashActual, type ModelState, type Rule } from "@/types/model";
import { applyDrivers, keepOrBuild } from "./applyDrivers";
import { CASH_COLUMNS, CATEGORY, fromPct, METHOD, reverse } from "./mapping";
import type { ImportIssue, ImportRow, ReadResult, Value } from "./read";
import { SHEETS, type SheetId } from "./spec";

/** Turns read template rows into a new model state; each chosen tab replaces its list. */

export type ImportChoice = "drivers" | "costs" | "payroll" | "assets" | "loans" | "actuals";
export interface ImportOutcome { state: ModelState | null; issues: ImportIssue[]; newUnits: string[] }

const num = (v: Value, fallback: number) => (typeof v === "number" ? v : fallback);
const str = (v: Value) => (typeof v === "string" ? v : "");
const month = (v: Value, fallback = 1) => Math.max(0, num(v, fallback) - 1);
const sheetName = (id: SheetId) => SHEETS.find((s) => s.id === id)!.name;

/** Headcount rule from the template; keeps the app's own rule when the numbers shown are unchanged. */
function headcountRule(old: Rule | undefined, v: ImportRow["values"]): Rule {
  const start = month(v.start);
  const hc = num(v.headcount, 0);
  const later = typeof v.later === "number" ? v.later : null;
  const laterMonth = month(v.laterMonth, start + 13);
  if (old) {
    const step = old.phases.find((p) => p.resetValue !== null);
    const same = old.startValue === hc && old.startMonth === start && (step?.resetValue ?? null) === later && (!step || step.fromMonth === laterMonth);
    if (same) return old;
  }
  return later === null ? flatRule(hc, start)
    : { ...flatRule(hc, start), phases: [{ fromMonth: laterMonth, growthPct: 0, basis: "monthly", resetValue: later }] };
}

/** Template tabs that belong to each import choice. */
export const CHOICE_SHEETS: Record<ImportChoice, SheetId[]> = {
  drivers: ["drivers", "sold", "direct"], costs: ["costs"], payroll: ["payroll"], assets: ["assets"], loans: ["loans"], actuals: ["actuals"],
};

export function applyImport(state: ModelState, read: ReadResult, choose: Set<ImportChoice>): ImportOutcome {
  const chosenNames = new Set([...choose].flatMap((c) => CHOICE_SHEETS[c].map(sheetName)));
  const issues = read.issues.filter((i) => chosenNames.has(i.sheet));
  const units = [...state.businessUnits];
  const newUnits: string[] = [];
  const unitId = (name: string) => {
    const hit = units.find((u) => u.name.toLowerCase() === name.trim().toLowerCase());
    if (hit) return hit.id;
    const u = { id: newId("bu"), name: name.trim() || "New business unit", central: false };
    units.splice(Math.max(0, units.findIndex((x) => x.central)), 0, u);
    newUnits.push(u.name);
    return u.id;
  };
  const rows = (id: SheetId) => read.rows[id] ?? [];
  const next: ModelState = structuredClone(state);

  if (choose.has("drivers") && rows("drivers").length) {
    next.revenueDrivers = applyDrivers(state, { drivers: rows("drivers"), sold: rows("sold"), direct: rows("direct") }, unitId, issues);
  }
  if (choose.has("costs") && rows("costs").length) {
    next.costDrivers = rows("costs").map(({ values: v }) => {
      const old = state.costDrivers.find((c) => c.id === v.id);
      const percent = v.type === "% of revenue";
      return {
        id: old?.id ?? newId("cost"), name: str(v.name), enabled: v.enabled !== false, unitId: unitId(str(v.unit)),
        category: reverse(CATEGORY, v.category) ?? "opex_ga", type: percent ? "percent_of_revenue" : "fixed_monthly",
        rule: keepOrBuild(old?.rule, percent ? fromPct(num(v.value, 0)) : num(v.value, 0), num(v.raise, 0), month(v.start)),
        revenueScope: v.scope === "Company" ? "company" : "unit",
      };
    });
  }
  if (choose.has("payroll") && rows("payroll").length) {
    next.payroll = rows("payroll").map(({ values: v }) => {
      const old = state.payroll.find((p) => p.id === v.id);
      return {
        id: old?.id ?? newId("pay"), title: str(v.title), enabled: v.enabled !== false, unitId: unitId(str(v.unit)),
        category: reverse(CATEGORY, v.category) ?? "opex_ga", headcount: headcountRule(old?.headcount, v),
        monthlySalary: num(v.salary, 0), annualRaisePct: num(v.raise, 0), employerCostPct: num(v.employer, 0),
      };
    });
  }
  if (choose.has("assets") && rows("assets").length) {
    next.assets = rows("assets").map(({ values: v }) => {
      const old = state.assets.find((a) => a.id === v.id);
      return {
        id: old?.id ?? newId("asset"), name: str(v.name), enabled: v.enabled !== false, unitId: unitId(str(v.unit)),
        category: str(v.category) || "Equipment", purchaseMonth: month(v.month), cost: num(v.cost, 0), usefulLifeMonths: Math.max(1, num(v.life, 60)),
        method: reverse(METHOD, v.method) ?? "straight_line", decliningRatePct: num(v.rate, 40), salvageValue: num(v.salvage, 0),
      };
    });
  }
  if (choose.has("loans") && rows("loans").length) {
    next.debtItems = rows("loans").map(({ values: v }) => {
      const old = state.debtItems.find((l) => l.id === v.id);
      return {
        id: old?.id ?? newId("debt"), name: str(v.name), enabled: v.enabled !== false, principal: num(v.principal, 0),
        annualInterestRate: fromPct(num(v.rate, 0)), startMonth: month(v.month), termMonths: Math.max(1, num(v.term, 12)),
      };
    });
  }
  if (choose.has("actuals") && rows("actuals").length) {
    next.cashActuals = rows("actuals").map(({ values: v }): CashActual => ({
      month: month(v.month),
      values: Object.fromEntries(CASH_COLUMNS.filter((k) => typeof v[k] === "number").map((k) => [k, v[k] as number])),
      closingCash: typeof v.closing === "number" ? v.closing : null,
    }));
  }
  next.businessUnits = units;

  const parsed = ModelStateSchema.safeParse(next);
  if (!parsed.success) {
    for (const issue of parsed.error.issues.slice(0, 12)) {
      const [list, index] = issue.path as [string, number];
      const sheet = { revenueDrivers: "drivers", costDrivers: "costs", payroll: "payroll", assets: "assets", debtItems: "loans", cashActuals: "actuals" }[list] as SheetId | undefined;
      const row = sheet && typeof index === "number" ? rows(sheet)[index]?.row ?? null : null;
      issues.push({ sheet: sheet ? sheetName(sheet) : "Model", row, message: `${issue.path.slice(2).join(".") || list}: ${issue.message}` });
    }
  }
  return { state: parsed.success && issues.length === 0 ? parsed.data : null, issues, newUnits };
}
