import { RAMP_PRESETS } from "@/engine/ramp";
import type { DirectCostKind, Offering } from "@/types/model";
import {
  CENTRAL_UNIT, type AssetAnswer, type CostAnswer, type DirectCostAnswer, type LoanAnswer, type RoleAnswer,
  type SetupAnswers, type StreamAnswer,
} from "./answers";

/** Starting answers and presets for the guided setup. */

let seq = 0;
export const answerId = (p: string) => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

const DIRECT_DEFAULTS: Record<DirectCostKind, { name: string; value: number; minutes: number }> = {
  per_unit: { name: "Product cost", value: 20, minutes: 0 },
  percent_of_revenue: { name: "Commission / fees", value: 5, minutes: 0 },
  labor: { name: "Staff time", value: 25, minutes: 45 },
  fixed_monthly: { name: "Equipment maintenance", value: 500, minutes: 0 },
};

export const newDirectCostAnswer = (kind: DirectCostKind): DirectCostAnswer => ({
  id: answerId("dc"), kind, ...DIRECT_DEFAULTS[kind], raisePct: 0,
});

/** Typical direct costs: products carry goods + handling; services carry staff time + consumables. */
export const directCostsFor = (offering: Offering): DirectCostAnswer[] => offering === "product"
  ? [
    { ...newDirectCostAnswer("per_unit"), name: "Product cost", value: 20 },
    { ...newDirectCostAnswer("per_unit"), name: "Handling & packaging", value: 3 },
    { ...newDirectCostAnswer("percent_of_revenue"), name: "Payment fees", value: 2.5 },
  ]
  : [
    { ...newDirectCostAnswer("labor"), name: "Technician time", value: 25, minutes: 45 },
    { ...newDirectCostAnswer("per_unit"), name: "Consumables", value: 4 },
  ];

export const newStreamAnswer = (unitId: string, offering: Offering = "product"): StreamAnswer => {
  const preset = RAMP_PRESETS.find((p) => p.id === (offering === "service" ? "clinic" : "retail"))!.ramp;
  return {
    id: answerId("rev"), name: "", offering, kind: "units", openings: [{ unitId, openMonth: 0, scalePct: 100 }],
    mature: offering === "product" ? 400 : 200, ...preset, season: null,
    price: offering === "product" ? 50 : 80, priceRaisePct: 3, directCosts: directCostsFor(offering),
  };
};

/** Sensible mature level when the charging model changes. */
export const matureFor = (kind: StreamAnswer["kind"], offering: Offering) =>
  kind === "monthly" ? 20_000 : kind === "subscription" ? 200 : offering === "product" ? 400 : 200;

const cost = (name: string, unitId: string, category: CostAnswer["category"], amount: number, raisePct: number): CostAnswer => ({
  id: answerId("cost"), include: true, name, unitId, category, kind: "fixed", amount, startMonth: 0, raisePct,
});

export const defaultCostAnswers = (unitId: string): CostAnswer[] => [
  cost("Rent", unitId, "opex_ga", 3_000, 4),
  cost("Utilities", unitId, "opex_ga", 400, 3),
  cost("Marketing", unitId, "opex_sm", 2_000, 0),
  cost("Software & tools", CENTRAL_UNIT.id, "opex_rnd", 300, 0),
  cost("Accounting, legal & insurance", CENTRAL_UNIT.id, "opex_ga", 800, 2),
];

export const newRoleAnswer = (unitId: string, title = "New role"): RoleAnswer => ({
  id: answerId("pay"), title, unitId, category: "opex_ga", headcount: 1, startMonth: 0, laterHeadcount: null, laterMonth: 12,
  monthlySalary: 4_000, raisePct: 4, employerPct: 12,
});

export const newAssetAnswer = (unitId: string): AssetAnswer => ({
  id: answerId("asset"), name: "Equipment", unitId, category: "Equipment", cost: 20_000, month: 0, lifeYears: 5,
  method: "straight_line", ratePct: 40, salvage: 0,
});

export const newLoanAnswer = (): LoanAnswer => ({ id: answerId("debt"), name: "Bank loan", amount: 100_000, ratePct: 8, month: 0, termYears: 3 });

/** Next calendar month as YYYY-MM (the usual first month of a plan). */
export function nextMonth(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function emptyAnswers(now = new Date()): SetupAnswers {
  const main = { id: "bu-main", name: "Main business" };
  return {
    businessName: "", description: "", startDate: nextMonth(now), horizonYears: 3, currency: "USD", initialCash: 100_000,
    units: [main],
    streams: [{ ...newStreamAnswer(main.id), name: "Main product" }],
    costs: defaultCostAnswers(main.id),
    roles: [{ ...newRoleAnswer(CENTRAL_UNIT.id, "Founder / manager"), monthlySalary: 6_000 }],
    assets: [],
    loans: [],
    dsoDays: 30, dpoDays: 30, taxPct: 25, minCashBuffer: 20_000,
  };
}
