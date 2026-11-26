import { create } from "zustand";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { calculateModel } from "@/engine/calculateModel";
import { computeModelDiff, type AuditLogEntry } from "@/engine/diffEngine";
import type { CalculatedModel } from "@/engine/types";
import { growthCurve } from "@/engine/inputHelpers";
import {
  ModelStateSchema,
  type CapexItem, type CostCategory, type CostDriver, type DebtItem,
  type ModelConfig, type ModelState, type RevenueDriver, type RevenueDriverType,
} from "@/types/model";
import type { CopilotProposal } from "@/copilot/schemas";
import { describeConfigUpdate, describeItemUpdate, fieldLabel } from "./actionLabels";
import { describeProposal, mergeProposal } from "./proposal";
import { newCapexItem, newCostDriver, newDebtItem, newRevenueDriver } from "./factories";

const HISTORY_LIMIT = 100;
const AUDIT_LIMIT = 200;

type Patch<T> = Partial<Omit<T, "id">>;
interface Items {
  revenueDrivers: RevenueDriver;
  costDrivers: CostDriver;
  capexItems: CapexItem;
  debtItems: DebtItem;
}
type Collection = keyof Items;
const itemsOf = <C extends Collection>(s: ModelState, c: C) => s[c] as unknown as Items[C][];

/** A 36-month input series that the growth-ramp helper can fill. */
export type SeriesTarget =
  | { kind: "revenue"; id: string; field: "pricePerUnit" | "volume" | "monthlyAmount" }
  | { kind: "cost"; id: string; field: "monthlyInputs" };

export interface ModelStore {
  state: ModelState;
  calculated: CalculatedModel;
  auditLog: AuditLogEntry[];
  lastChangedMetrics: string[];
  /** Previous states, oldest first; undo pops the last one. */
  history: ModelState[];
  historyLabels: string[];
  /** Set when a mutation was rejected by schema validation. */
  lastError: string | null;

  updateConfig: (patch: Partial<ModelConfig>) => void;
  addRevenueDriver: (type?: RevenueDriverType) => void;
  updateRevenueDriver: (id: string, patch: Patch<RevenueDriver>, label?: string) => void;
  removeRevenueDriver: (id: string) => void;
  addCostDriver: (category?: CostCategory) => void;
  updateCostDriver: (id: string, patch: Patch<CostDriver>, label?: string) => void;
  removeCostDriver: (id: string) => void;
  addCapexItem: () => void;
  updateCapexItem: (id: string, patch: Patch<CapexItem>, label?: string) => void;
  removeCapexItem: (id: string) => void;
  addDebtItem: () => void;
  updateDebtItem: (id: string, patch: Patch<DebtItem>, label?: string) => void;
  removeDebtItem: (id: string) => void;
  /** Fill a series with start × (1 + momGrowthRate)^n from `fromMonth` (zeros before). */
  applyGrowthCurve: (target: SeriesTarget, start: number, momGrowthRate: number, fromMonth?: number) => void;
  /** Merge an AI proposal as ONE undoable change; its audit entry carries the AI's filled gaps. */
  applyCopilotChanges: (proposal: CopilotProposal) => boolean;
  /** Store the AI's plain-English note on an audit entry (not a model change: no history). */
  attachAuditNote: (entryId: string, note: string) => void;
  undo: () => void;
  resetToDefault: () => void;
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

    applyGrowthCurve: (target, start, momGrowthRate, fromMonth = 0) => {
      const series = growthCurve(start, momGrowthRate, fromMonth);
      const c = target.kind === "revenue" ? "revenueDrivers" : "costDrivers";
      const label = `Applied growth ramp to ${nameOf(c, target.id)} ${fieldLabel(target.field)}`;
      if (target.kind === "revenue") update("revenueDrivers", target.id, { [target.field]: series }, label);
      else update("costDrivers", target.id, { [target.field]: series }, label);
    },

    applyCopilotChanges: (proposal) => {
      const label = describeProposal(get().state, proposal);
      const filledGaps = proposal.filledGaps.length ? proposal.filledGaps : undefined;
      return commit(label, (s) => mergeProposal(s, proposal), { filledGaps });
    },

    attachAuditNote: (entryId, note) =>
      set((cur) => ({ auditLog: cur.auditLog.map((e) => (e.id === entryId ? { ...e, note } : e)) })),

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
