"use client";

import { useMemo } from "react";
import { computeInsights, type ModelInsights } from "@/engine/insights";
import { calculateScenario } from "@/engine/scenarios";
import type { CalculatedModel } from "@/engine/types";
import { useModelStore } from "@/store/useModelStore";
import type { ScenarioId } from "@/types/model";

export interface ScenarioResult {
  id: ScenarioId;
  label: string;
  /** Validated categorical slot: base = 1 (blue), worst = 2 (orange), best = 3 (aqua). */
  color: string;
  calc: CalculatedModel;
  insights: ModelInsights;
}

export const SCENARIO_META: { id: ScenarioId; label: string; color: string }[] = [
  { id: "worst", label: "Worst case", color: "var(--series-2)" },
  { id: "base", label: "Base case", color: "var(--series-1)" },
  { id: "best", label: "Best case", color: "var(--series-3)" },
];

/** The three scenarios, recalculated whenever the model changes. */
export function useScenarioResults(): ScenarioResult[] {
  const state = useModelStore((s) => s.state);
  const baseCalc = useModelStore((s) => s.calculated);
  return useMemo(
    () => SCENARIO_META.map((m) => {
      const calc = m.id === "base" ? baseCalc : calculateScenario(state, m.id);
      return { ...m, calc, insights: computeInsights(calc) };
    }),
    [state, baseCalc],
  );
}
