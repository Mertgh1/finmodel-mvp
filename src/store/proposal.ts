import type { CopilotProposal } from "@/copilot/schemas";
import type { ModelState } from "@/types/model";

/** Replace items whose id already exists; append the rest (order preserved). */
function upsert<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const byId = new Map(incoming.map((i) => [i.id, i]));
  const ids = new Set(existing.map((i) => i.id));
  return [...existing.map((i) => byId.get(i.id) ?? i), ...incoming.filter((i) => !ids.has(i.id))];
}

/** Pure merge of an AI proposal into the model state. */
export function mergeProposal(state: ModelState, p: CopilotProposal): ModelState {
  return {
    ...state,
    businessUnits: upsert(state.businessUnits, p.businessUnits),
    revenueDrivers: upsert(state.revenueDrivers, p.revenueDrivers),
    costDrivers: upsert(state.costDrivers, p.costDrivers),
    payroll: upsert(state.payroll, p.payroll),
    assets: upsert(state.assets, p.assets),
    debtItems: upsert(state.debtItems, p.debtItems),
  };
}

const named = (p: CopilotProposal) => [
  ...p.revenueDrivers.map((i) => ({ id: i.id, name: i.name })),
  ...p.costDrivers.map((i) => ({ id: i.id, name: i.name })),
  ...p.payroll.map((i) => ({ id: i.id, name: i.title })),
  ...p.assets.map((i) => ({ id: i.id, name: i.name })),
  ...p.debtItems.map((i) => ({ id: i.id, name: i.name })),
];

/** Which proposed items replace existing ones (by id) vs. are new. */
export function classifyProposal(state: ModelState, p: CopilotProposal) {
  const existing = new Set([
    ...state.revenueDrivers, ...state.costDrivers, ...state.payroll, ...state.assets, ...state.debtItems,
  ].map((i) => i.id));
  const items = named(p);
  return {
    added: items.filter((i) => !existing.has(i.id)).map((i) => i.name),
    updated: items.filter((i) => existing.has(i.id)).map((i) => i.name),
  };
}

const list = (names: string[]) =>
  names.length <= 3 ? names.join(", ") : `${names.slice(0, 3).join(", ")} +${names.length - 3} more`;

/** Audit label, e.g. "AI Co-Pilot: added B2B Wholesale, Warehouse Lease; updated Store Rent". */
export function describeProposal(state: ModelState, p: CopilotProposal): string {
  const { added, updated } = classifyProposal(state, p);
  const parts = [added.length && `added ${list(added)}`, updated.length && `updated ${list(updated)}`].filter(Boolean);
  return `AI Co-Pilot: ${parts.join("; ") || "no changes"}`;
}
