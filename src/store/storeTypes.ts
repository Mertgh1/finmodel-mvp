import type { CopilotProposal } from "@/copilot/schemas";
import type { AuditLogEntry } from "@/engine/diffEngine";
import type { CalculatedModel } from "@/engine/types";
import type {
  Asset, BusinessBrief, BusinessUnit, CashLine, CostDriver, DebtItem, DirectCost, ModelConfig, ModelState,
  PayrollRole, RevenueDriver, Rule, ScenarioLevers,
} from "@/types/model";

export type Patch<T> = Partial<Omit<T, "id">>;

/** Lists of items the user adds, edits, duplicates and removes. */
export interface ItemTypes {
  revenueDrivers: RevenueDriver;
  costDrivers: CostDriver;
  payroll: PayrollRole;
  assets: Asset;
  debtItems: DebtItem;
  businessUnits: BusinessUnit;
}
export type Collection = keyof ItemTypes;

/** Which rule an edit targets. */
export type RuleTarget =
  | { kind: "revenue"; id: string; field: "price" | "volume" | "amount" }
  | { kind: "cost"; id: string }
  | { kind: "direct"; id: string; costId: string }
  | { kind: "headcount"; id: string };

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

  addItem: <C extends Collection>(c: C, item: ItemTypes[C]) => void;
  updateItem: <C extends Collection>(c: C, id: string, patch: Patch<ItemTypes[C]>, label?: string) => void;
  /** Removing a business unit moves its items to the central unit. */
  removeItem: (c: Collection, id: string) => void;
  duplicateItem: (c: Exclude<Collection, "businessUnits">, id: string) => void;

  addDirectCost: (driverId: string, cost: DirectCost) => void;
  updateDirectCost: (driverId: string, costId: string, patch: Patch<DirectCost>, label?: string) => void;
  removeDirectCost: (driverId: string, costId: string) => void;

  /** Replace a whole rule (growth, start, seasonality…). */
  updateRule: (target: RuleTarget, rule: Rule, label?: string) => void;
  /** Type a value into one month (null clears the manual edit and returns to the rule). */
  setCellOverride: (target: RuleTarget, month: number, value: number | null) => void;

  /** Record (or clear with null) an actual cash amount for a month and line. */
  setCashActual: (month: number, line: CashLine, value: number | null) => void;
  /** Record (or clear) the actual bank balance at a month's end. */
  setActualClosingCash: (month: number, value: number | null) => void;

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
