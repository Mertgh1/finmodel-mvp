import type { CopilotProposal } from "@/copilot/schemas";
import type { AuditLogEntry } from "@/engine/diffEngine";
import type { CalculatedModel } from "@/engine/types";
import type {
  BusinessBrief, CapexItem, CostCategory, CostDriver, DebtItem, ModelConfig, ModelState,
  RevenueDriver, RevenueDriverType, Rule, ScenarioLevers,
} from "@/types/model";

export type Patch<T> = Partial<Omit<T, "id">>;

/** Which rule an edit targets: a revenue stream's price / volume / amount, or a cost's rule. */
export type RuleTarget =
  | { kind: "revenue"; id: string; field: "price" | "volume" | "amount" }
  | { kind: "cost"; id: string };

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
  updateBusiness: (patch: Partial<BusinessBrief>) => void;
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
  /** Replace a whole rule (growth, start, seasonality…). */
  updateRule: (target: RuleTarget, rule: Rule, label?: string) => void;
  /** Type a value into one month (null clears the manual edit and returns to the rule). */
  setCellOverride: (target: RuleTarget, month: number, value: number | null) => void;
  /** Adjust the worst- or best-case levers. */
  updateScenario: (id: "worst" | "best", patch: Partial<ScenarioLevers>) => void;
  /** Replace the whole model (e.g. from the guided setup) as one undoable change. */
  loadModel: (state: ModelState, label: string, filledGaps?: string[]) => boolean;
  /** Merge an AI proposal as ONE undoable change; its audit entry carries the AI's filled gaps. */
  applyCopilotChanges: (proposal: CopilotProposal) => boolean;
  /** Store the AI's plain-English note on an audit entry (not a model change: no history). */
  attachAuditNote: (entryId: string, note: string) => void;
  /** Restore a saved model as the starting point (no audit entry, empty undo history). */
  restoreModel: (state: ModelState) => void;
  undo: () => void;
  resetToDefault: () => void;
}
