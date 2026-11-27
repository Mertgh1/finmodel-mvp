import { create } from "zustand";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { calculateModel } from "@/engine/calculateModel";
import { computeModelDiff, type AuditLogEntry } from "@/engine/diffEngine";
import { setOverride } from "@/engine/rules";
import {
  ModelStateSchema,
  type CapexItem, type CostDriver, type DebtItem, type ModelState, type RevenueDriver, type Rule,
} from "@/types/model";
import { describeConfigUpdate, describeItemUpdate, describeScenarioUpdate, fieldLabel } from "./actionLabels";
import { newCapexItem, newCostDriver, newDebtItem, newRevenueDriver } from "./factories";
import { describeProposal, mergeProposal } from "./proposal";
import type { ModelStore, Patch, RuleTarget } from "./storeTypes";

export type { ModelStore, RuleTarget } from "./storeTypes";

const HISTORY_LIMIT = 100;
const AUDIT_LIMIT = 200;

interface Items {
  revenueDrivers: RevenueDriver;
  costDrivers: CostDriver;
  capexItems: CapexItem;
  debtItems: DebtItem;
}
type Collection = keyof Items;
const itemsOf = <C extends Collection>(s: ModelState, c: C) => s[c] as unknown as Items[C][];

/** Current rule at a target (undefined if the item is gone). */
export function ruleAt(state: ModelState, t: RuleTarget): Rule | undefined {
  return t.kind === "revenue"
    ? state.revenueDrivers.find((d) => d.id === t.id)?.[t.field]
    : state.costDrivers.find((d) => d.id === t.id)?.rule;
}

export const useModelStore = create<ModelStore>()((set, get) => {
  /**
   * Single mutation path: validate → recalc → diff → log → history.
   * Returns true when the change was applied.
   */
  const commit = (label: string, recipe: (s: ModelState) => ModelState, extra: Partial<AuditLogEntry> = {}): boolean => {
    const cur = get();
    const next = recipe(cur.state);
    if (next === cur.state) return false;
    const parsed = ModelStateSchema.safeParse(next);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      set({ lastError: `${label} rejected: ${issue.path.join(".")} ${issue.message}` });
      return false;
    }
    const calculated = calculateModel(next);
    const diff = computeModelDiff(cur.state, next, cur.calculated, calculated, label);
    if (!diff) return false;
    const entry = { ...diff, ...extra };
    set({
      state: next,
      calculated,
      auditLog: [entry, ...cur.auditLog].slice(0, AUDIT_LIMIT),
      lastChangedMetrics: entry.changedMetrics,
      history: [...cur.history, cur.state].slice(-HISTORY_LIMIT),
      historyLabels: [...cur.historyLabels, label].slice(-HISTORY_LIMIT),
      lastError: null,
    });
    return true;
  };

  const nameOf = (c: Collection, id: string) =>
    itemsOf(get().state, c).find((i) => i.id === id)?.name ?? "item";
  const exists = (c: Collection, id: string) => itemsOf(get().state, c).some((i) => i.id === id);

  const add = <C extends Collection>(c: C, item: Items[C]) =>
    commit(`Added ${item.name}`, (s) => ({ ...s, [c]: [...itemsOf(s, c), item] }));

  const update = <C extends Collection>(c: C, id: string, patch: Patch<Items[C]>, label?: string) => {
    if (!exists(c, id)) return;
    commit(label ?? describeItemUpdate(nameOf(c, id), patch), (s) => ({
      ...s,
      [c]: itemsOf(s, c).map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));
  };

  const remove = (c: Collection, id: string) => {
    if (!exists(c, id)) return;
    commit(`Removed ${nameOf(c, id)}`, (s) => ({ ...s, [c]: itemsOf(s, c).filter((i) => i.id !== id) }));
  };

  return {
    state: DEFAULT_MODEL_STATE,
    calculated: calculateModel(DEFAULT_MODEL_STATE),
    auditLog: [],
    lastChangedMetrics: [],
    history: [],
    historyLabels: [],
    lastError: null,

    updateConfig: (patch) =>
      commit(describeConfigUpdate(patch, patch.currency ?? get().state.config.currency), (s) => ({
        ...s,
        config: { ...s.config, ...patch },
      })),

    addRevenueDriver: (type) => add("revenueDrivers", newRevenueDriver(type)),
    updateRevenueDriver: (id, patch, label) => update("revenueDrivers", id, patch, label),
    removeRevenueDriver: (id) => remove("revenueDrivers", id),

    addCostDriver: (category) => add("costDrivers", newCostDriver(category)),
    updateCostDriver: (id, patch, label) => update("costDrivers", id, patch, label),
    removeCostDriver: (id) => remove("costDrivers", id),

    addCapexItem: () => add("capexItems", newCapexItem()),
    updateCapexItem: (id, patch, label) => update("capexItems", id, patch, label),
    removeCapexItem: (id) => remove("capexItems", id),

    addDebtItem: () => add("debtItems", newDebtItem()),
    updateDebtItem: (id, patch, label) => update("debtItems", id, patch, label),
    removeDebtItem: (id) => remove("debtItems", id),

    updateBusiness: (patch) =>
      commit("Updated business brief", (s) => ({ ...s, business: { ...s.business, ...patch } })),

    updateRule: (target, rule, label) => {
      const name = nameOf(target.kind === "revenue" ? "revenueDrivers" : "costDrivers", target.id);
      const text = label ?? (target.kind === "revenue" ? `Updated ${name} ${fieldLabel(target.field)} rule` : `Updated ${name} rule`);
      if (target.kind === "revenue") update("revenueDrivers", target.id, { [target.field]: rule }, text);
      else update("costDrivers", target.id, { rule }, text);
    },

    setCellOverride: (target, month, value) => {
      const rule = ruleAt(get().state, target);
      if (!rule) return;
      const name = nameOf(target.kind === "revenue" ? "revenueDrivers" : "costDrivers", target.id);
      const label = value === null ? `Cleared manual value for ${name} in M${month + 1}` : `Set ${name} M${month + 1} manually`;
      get().updateRule(target, setOverride(rule, month, value), label);
    },

    updateScenario: (id, patch) =>
      commit(describeScenarioUpdate(id, patch), (s) => ({
        ...s,
        scenarios: { ...s.scenarios, [id]: { ...s.scenarios[id], ...patch } },
      })),

    loadModel: (state, label, filledGaps) =>
      commit(label, () => state, filledGaps?.length ? { filledGaps } : {}),

    applyCopilotChanges: (proposal) => {
      const label = describeProposal(get().state, proposal);
      const filledGaps = proposal.filledGaps.length ? proposal.filledGaps : undefined;
      return commit(label, (s) => mergeProposal(s, proposal), { filledGaps });
    },

    attachAuditNote: (entryId, note) =>
      set((cur) => ({ auditLog: cur.auditLog.map((e) => (e.id === entryId ? { ...e, note } : e)) })),

    restoreModel: (state) =>
      set({ state, calculated: calculateModel(state), auditLog: [], lastChangedMetrics: [], history: [], historyLabels: [], lastError: null }),

    undo: () => {
      const cur = get();
      const prev = cur.history.at(-1);
      if (!prev) return;
      const calculated = calculateModel(prev);
      const label = `Undo: ${cur.historyLabels.at(-1) ?? "last change"}`;
      const entry = computeModelDiff(cur.state, prev, cur.calculated, calculated, label);
      set({
        state: prev,
        calculated,
        auditLog: entry ? [entry, ...cur.auditLog].slice(0, AUDIT_LIMIT) : cur.auditLog,
        lastChangedMetrics: entry?.changedMetrics ?? [],
        history: cur.history.slice(0, -1),
        historyLabels: cur.historyLabels.slice(0, -1),
        lastError: null,
      });
    },

    resetToDefault: () => commit("Reset to default model", () => structuredClone(DEFAULT_MODEL_STATE)),
  };
});
