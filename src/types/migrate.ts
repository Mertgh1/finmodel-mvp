import { LegacyV2StateSchema, type LegacyV2State } from "./legacyV2";
import { MODEL_VERSION, ModelStateSchema, type CostDriver, type DirectCost, type ModelState } from "./model";

type Loose = Record<string, unknown>;

/**
 * v3 → v4: each revenue driver is sold in its single unit from Month 1 (deployments), keeps
 * its custom rule (growth mode "rule"), and gets a ramp-up profile ready for when it switches.
 */
export function upgradeV3(state: Loose): Loose {
  const drivers = (state.revenueDrivers as Loose[] | undefined) ?? [];
  return {
    ...state,
    version: MODEL_VERSION,
    revenueDrivers: drivers.map((d) => {
      const { unitId, ...rest } = d;
      const direct = d.type === "monthly_direct";
      const ref = ((direct ? d.amount : d.volume) as { startValue?: number } | undefined)?.startValue ?? 0;
      return {
        ...rest,
        deployments: [{ unitId, openMonth: 0, scalePct: 100 }],
        growthMode: "rule",
        ramp: { matureValue: ref, startPct: 100, monthsToMature: 0, shape: "fast_then_slow", matureGrowthPct: 0 },
        season: null,
      };
    }),
  };
}

/**
 * Brings saved models (browser storage or files) up to the current schema.
 * v2 → v3: COGS lines tied to streams become each driver's direct costs, other costs move into
 * a main business unit, CapEx items become asset-register entries (straight-line).
 */

const MAIN = "bu-main";
const CENTRAL = "bu-central";

export function migrateV2(old: LegacyV2State): ModelState {
  const unitStreams = new Set(old.revenueDrivers.filter((d) => d.type !== "monthly_direct").map((d) => d.id));
  const directFor = (streamId: string): DirectCost[] =>
    old.costDrivers
      .filter((c) => c.category === "cogs" && c.type !== "fixed_monthly")
      .filter((c) => c.linkedStreamIds.length === 0 || c.linkedStreamIds.includes(streamId))
      .filter((c) => c.type === "percent_of_revenue" || unitStreams.has(streamId))
      .map((c) => ({
        id: `${c.id}-${streamId}`,
        name: c.name,
        kind: c.type === "per_unit_sold" ? "per_unit" : "percent_of_revenue",
        rule: c.rule,
        minutesPerUnit: 0,
      }));

  const costDrivers: CostDriver[] = old.costDrivers
    .filter((c) => !(c.category === "cogs" && c.type !== "fixed_monthly"))
    .filter((c) => c.type !== "per_unit_sold")
    .map((c) => ({
      id: c.id, name: c.name, enabled: c.enabled, unitId: MAIN, category: c.category,
      type: c.type === "percent_of_revenue" ? "percent_of_revenue" : "fixed_monthly",
      rule: c.rule, revenueScope: "company",
    }));

  return ModelStateSchema.parse(upgradeV3({
    version: 3,
    business: old.business,
    config: { ...old.config, minCashBuffer: 0, allocation: "none" },
    businessUnits: [
      { id: MAIN, name: old.business.name || "Main business", central: false },
      { id: CENTRAL, name: "Central / HQ", central: true },
    ],
    revenueDrivers: old.revenueDrivers.map((d) => ({
      ...d,
      unitId: MAIN,
      offering: d.type === "unit_price_volume" ? "product" : "service",
      directCosts: directFor(d.id),
    })),
    costDrivers,
    payroll: [],
    assets: old.capexItems.map((c) => ({
      id: c.id, name: c.name, enabled: c.enabled, unitId: MAIN, category: "Equipment", purchaseMonth: c.purchaseMonth,
      cost: c.amount, usefulLifeMonths: c.usefulLifeMonths, method: "straight_line", decliningRatePct: 0, salvageValue: 0,
    })),
    debtItems: old.debtItems,
    scenarios: old.scenarios,
    cashActuals: [],
  }));
}

/** Any saved model → current schema, or null if it can't be read. */
export function migrateModel(raw: unknown): ModelState | null {
  const current = ModelStateSchema.safeParse(raw);
  if (current.success) return current.data;
  if (raw && typeof raw === "object" && (raw as Loose).version === 3) {
    const v3 = ModelStateSchema.safeParse(upgradeV3(raw as Loose));
    if (v3.success) return v3.data;
  }
  const v2 = LegacyV2StateSchema.safeParse(raw);
  if (v2.success) {
    try {
      return migrateV2(v2.data);
    } catch {
      return null;
    }
  }
  return null;
}
