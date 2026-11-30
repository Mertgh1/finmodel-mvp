import type { CashLine, ModelState, Rule } from "@/types/model";
import { describeItemUpdate, fieldLabel } from "./actionLabels";
import { newId } from "./factories";
import type { Collection, ItemTypes, ModelStore, Patch, RuleTarget } from "./storeTypes";

/**
 * Pure state transforms behind the store's item, rule and cash-actual actions. Each returns
 * a label (for the audit trail) and a recipe; the store commits them through one path.
 */

export type Change = { label: string; recipe: (s: ModelState) => ModelState } | null;

const list = <C extends Collection>(s: ModelState, c: C) => s[c] as unknown as ItemTypes[C][];
const nameOf = (item: { name?: string; title?: string } | undefined) => item?.name ?? item?.title ?? "item";
const find = (s: ModelState, c: Collection, id: string) => list(s, c).find((i) => i.id === id) as { name?: string; title?: string } | undefined;

export function addItem<C extends Collection>(c: C, item: ItemTypes[C]): Change {
  return { label: `Added ${nameOf(item as { name?: string; title?: string })}`, recipe: (s) => ({ ...s, [c]: [...list(s, c), item] }) };
}

export function updateItem<C extends Collection>(s: ModelState, c: C, id: string, patch: Patch<ItemTypes[C]>, label?: string): Change {
  const item = find(s, c, id);
  if (!item) return null;
  return {
    label: label ?? describeItemUpdate(nameOf(item), patch),
    recipe: (st) => ({ ...st, [c]: list(st, c).map((i) => (i.id === id ? { ...i, ...patch } : i)) }),
  };
}

export function removeItem(s: ModelState, c: Collection, id: string): Change {
  const item = find(s, c, id);
  if (!item) return null;
  if (c !== "businessUnits") {
    return { label: `Removed ${nameOf(item)}`, recipe: (st) => ({ ...st, [c]: list(st, c).filter((i) => i.id !== id) }) };
  }
  const central = s.businessUnits.find((u) => u.central);
  if (!central || central.id === id) return null; // the central unit always stays
  const move = <T extends { unitId: string }>(items: T[]) => items.map((i) => (i.unitId === id ? { ...i, unitId: central.id } : i));
  return {
    label: `Removed business unit ${nameOf(item)} (its items moved to ${central.name})`,
    recipe: (st) => ({
      ...st,
      businessUnits: st.businessUnits.filter((u) => u.id !== id),
      revenueDrivers: st.revenueDrivers.map((d) => {
        if (!d.deployments.some((x) => x.unitId === id)) return d;
        const rest = d.deployments.filter((x) => x.unitId !== id);
        const moved = d.deployments.find((x) => x.unitId === id)!;
        // Already sold centrally? Drop the removed unit; otherwise it now sells from the centre.
        const deployments = rest.some((x) => x.unitId === central.id) ? rest : [...rest, { ...moved, unitId: central.id }];
        return { ...d, deployments };
      }),
      costDrivers: move(st.costDrivers), payroll: move(st.payroll), assets: move(st.assets),
    }),
  };
}

export function duplicateItem(s: ModelState, c: Exclude<Collection, "businessUnits">, id: string): Change {
  const item = list(s, c).find((i) => i.id === id);
  if (!item) return null;
  const copy = structuredClone(item) as ItemTypes[typeof c] & { name?: string; title?: string };
  copy.id = newId(c === "revenueDrivers" ? "rev" : c === "costDrivers" ? "cost" : c === "payroll" ? "pay" : c === "assets" ? "asset" : "debt");
  if ("title" in copy && copy.title) copy.title = `${copy.title} (copy)`;
  else if (copy.name) copy.name = `${copy.name} (copy)`;
  if ("directCosts" in copy) copy.directCosts = copy.directCosts.map((d) => ({ ...d, id: newId("dc") }));
  return addItem(c, copy as never);
}

/** Current rule at a target (undefined if the item is gone). */
export function ruleAt(s: ModelState, t: RuleTarget): Rule | undefined {
  switch (t.kind) {
    case "revenue": return s.revenueDrivers.find((d) => d.id === t.id)?.[t.field];
    case "cost": return s.costDrivers.find((d) => d.id === t.id)?.rule;
    case "direct": return s.revenueDrivers.find((d) => d.id === t.id)?.directCosts.find((c) => c.id === t.costId)?.rule;
    case "headcount": return s.payroll.find((p) => p.id === t.id)?.headcount;
  }
}

export function ruleTargetName(s: ModelState, t: RuleTarget): string {
  switch (t.kind) {
    case "revenue": return `${nameOf(find(s, "revenueDrivers", t.id))} ${fieldLabel(t.field)}`;
    case "cost": return nameOf(find(s, "costDrivers", t.id));
    case "direct": {
      const d = s.revenueDrivers.find((x) => x.id === t.id);
      return `${d?.name ?? "driver"}: ${d?.directCosts.find((c) => c.id === t.costId)?.name ?? "direct cost"}`;
    }
    case "headcount": return `${nameOf(find(s, "payroll", t.id))} headcount`;
  }
}

export function updateRule(s: ModelState, t: RuleTarget, rule: Rule, label?: string): Change {
  if (!ruleAt(s, t)) return null;
  const text = label ?? `Updated ${ruleTargetName(s, t)} rule`;
  const recipe = (st: ModelState): ModelState => {
    switch (t.kind) {
      case "revenue": return { ...st, revenueDrivers: st.revenueDrivers.map((d) => (d.id === t.id ? { ...d, [t.field]: rule } : d)) };
      case "cost": return { ...st, costDrivers: st.costDrivers.map((d) => (d.id === t.id ? { ...d, rule } : d)) };
      case "headcount": return { ...st, payroll: st.payroll.map((p) => (p.id === t.id ? { ...p, headcount: rule } : p)) };
      case "direct": return {
        ...st,
        revenueDrivers: st.revenueDrivers.map((d) => (d.id !== t.id ? d
          : { ...d, directCosts: d.directCosts.map((c) => (c.id === t.costId ? { ...c, rule } : c)) })),
      };
    }
  };
  return { label: text, recipe };
}

/** Upsert one actual cash value (null removes it); empty months are dropped. */
export function setCashActual(s: ModelState, month: number, line: CashLine | "closing", value: number | null): Change {
  const label = value === null ? `Cleared actual ${line} for M${month + 1}` : `Entered actual ${line} for M${month + 1}`;
  return {
    label,
    recipe: (st) => {
      const existing = st.cashActuals.find((a) => a.month === month) ?? { month, values: {}, closingCash: null };
      const values = { ...existing.values };
      let closingCash = existing.closingCash;
      if (line === "closing") closingCash = value;
      else if (value === null) delete values[line];
      else values[line] = value;
      const others = st.cashActuals.filter((a) => a.month !== month);
      const empty = Object.keys(values).length === 0 && closingCash === null;
      return { ...st, cashActuals: empty ? others : [...others, { month, values, closingCash }].sort((a, b) => a.month - b.month) };
    },
  };
}

export type ItemActionStore = Pick<ModelStore, "addItem" | "updateItem" | "removeItem" | "duplicateItem">;
