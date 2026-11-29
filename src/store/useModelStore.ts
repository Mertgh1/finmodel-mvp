import { create } from "zustand";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { calculateModel } from "@/engine/calculateModel";
import { computeModelDiff, type AuditLogEntry } from "@/engine/diffEngine";
import { setOverride } from "@/engine/rules";
import { ModelStateSchema, type ModelState } from "@/types/model";
import { describeConfigUpdate, describeScenarioUpdate } from "./actionLabels";
import * as A from "./itemActions";
import { describeProposal, mergeProposal } from "./proposal";
import type { ModelStore } from "./storeTypes";

export type { Collection, ItemTypes, ModelStore, RuleTarget } from "./storeTypes";
export { ruleAt } from "./itemActions";

const HISTORY_LIMIT = 100;
const AUDIT_LIMIT = 200;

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
  const apply = (change: A.Change) => (change ? commit(change.label, change.recipe) : false);

  return {
    state: DEFAULT_MODEL_STATE,
    calculated: calculateModel(DEFAULT_MODEL_STATE),
    auditLog: [],
    lastChangedMetrics: [],
    history: [],
    historyLabels: [],
    lastError: null,

    updateConfig: (patch) =>
      commit(describeConfigUpdate(patch, patch.currency ?? get().state.config.currency), (s) => ({ ...s, config: { ...s.config, ...patch } })),
    updateBusiness: (patch) => commit("Updated business brief", (s) => ({ ...s, business: { ...s.business, ...patch } })),

    addItem: (c, item) => void apply(A.addItem(c, item)),
    updateItem: (c, id, patch, label) => void apply(A.updateItem(get().state, c, id, patch, label)),
    removeItem: (c, id) => void apply(A.removeItem(get().state, c, id)),
    duplicateItem: (c, id) => void apply(A.duplicateItem(get().state, c, id)),

    addDirectCost: (driverId, cost) => {
      const d = get().state.revenueDrivers.find((x) => x.id === driverId);
      if (d) get().updateItem("revenueDrivers", driverId, { directCosts: [...d.directCosts, cost] }, `Added ${cost.name} to ${d.name}`);
    },
    updateDirectCost: (driverId, costId, patch, label) => {
      const d = get().state.revenueDrivers.find((x) => x.id === driverId);
      const c = d?.directCosts.find((x) => x.id === costId);
      if (!d || !c) return;
      get().updateItem("revenueDrivers", driverId, {
        directCosts: d.directCosts.map((x) => (x.id === costId ? { ...x, ...patch } : x)),
      }, label ?? `Updated ${d.name}: ${c.name}`);
    },
    removeDirectCost: (driverId, costId) => {
      const d = get().state.revenueDrivers.find((x) => x.id === driverId);
      const c = d?.directCosts.find((x) => x.id === costId);
      if (d && c) get().updateItem("revenueDrivers", driverId, { directCosts: d.directCosts.filter((x) => x.id !== costId) }, `Removed ${c.name} from ${d.name}`);
    },

    updateRule: (target, rule, label) => void apply(A.updateRule(get().state, target, rule, label)),
    setCellOverride: (target, month, value) => {
      const rule = A.ruleAt(get().state, target);
      if (!rule) return;
      const name = A.ruleTargetName(get().state, target);
      const label = value === null ? `Cleared manual value for ${name} in M${month + 1}` : `Set ${name} M${month + 1} manually`;
      get().updateRule(target, setOverride(rule, month, value), label);
    },

    setCashActual: (month, line, value) => void apply(A.setCashActual(get().state, month, line, value)),
    setActualClosingCash: (month, value) => void apply(A.setCashActual(get().state, month, "closing", value)),

    updateScenario: (id, patch) =>
      commit(describeScenarioUpdate(id, patch), (s) => ({ ...s, scenarios: { ...s.scenarios, [id]: { ...s.scenarios[id], ...patch } } })),
    loadModel: (state, label, filledGaps) => commit(label, () => state, filledGaps?.length ? { filledGaps } : {}),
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
