import type { CalculatedModel } from "@/engine/types";
import type { CapexItem, CostDriver, DebtItem, ModelState, RevenueDriver } from "@/types/model";
import type { CellRegistry } from "./cellRegistry";

/** Everything a sheet builder needs. Only enabled items are exported. */
export interface ExportContext {
  state: ModelState;
  calc: CalculatedModel;
  reg: CellRegistry;
  revenue: RevenueDriver[];
  costs: CostDriver[];
  capex: CapexItem[];
  debt: DebtItem[];
  /** Horizon in months. */
  months: number;
}

export function createContext(state: ModelState, calc: CalculatedModel, reg: CellRegistry): ExportContext {
  return {
    state,
    calc,
    reg,
    revenue: state.revenueDrivers.filter((d) => d.enabled),
    costs: state.costDrivers.filter((d) => d.enabled),
    capex: state.capexItems.filter((i) => i.enabled),
    debt: state.debtItems.filter((i) => i.enabled),
    months: calc.months.length,
  };
}

/** Engine line for an item id (the engine keeps disabled items as zero rows). */
export function byId<T extends { id: string }>(items: T[], id: string): T {
  const found = items.find((i) => i.id === id);
  if (!found) throw new Error(`Missing calculated line for ${id}`);
  return found;
}

/** UTC first-of-month dates for each model month (Excel stores dates as UTC serials). */
export function monthDates(startDate: string, months: number): Date[] {
  const [y, mo] = startDate.split("-").map(Number);
  return Array.from({ length: months }, (_, m) => new Date(Date.UTC(y, mo - 1 + m, 1)));
}

export const subtitle = (state: ModelState, extra = "") =>
  `${state.config.horizonYears * 12}-month model from ${state.config.startDate} · ${state.config.currency}` +
  " · Blue = hardcoded input · Black = same-sheet formula · Green = cross-sheet link" +
  (extra ? ` · ${extra}` : "");
