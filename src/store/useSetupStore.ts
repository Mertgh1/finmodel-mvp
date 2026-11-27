import { create } from "zustand";
import { emptyAnswers, type SetupAnswers } from "@/setup/answers";

/** The guided-setup questionnaire: answers survive moving between steps and pages. */

export const SETUP_STEPS = ["Business", "Revenue", "Costs", "Investment & funding", "Cash & tax", "Review"] as const;

interface SetupStore {
  answers: SetupAnswers;
  step: number;
  setAnswers: (update: (a: SetupAnswers) => SetupAnswers) => void;
  setStep: (step: number) => void;
  reset: () => void;
}

export const useSetupStore = create<SetupStore>()((set) => ({
  answers: emptyAnswers(),
  step: 0,
  setAnswers: (update) => set((s) => ({ answers: update(s.answers) })),
  setStep: (step) => set({ step: Math.max(0, Math.min(SETUP_STEPS.length - 1, step)) }),
  reset: () => set({ answers: emptyAnswers(), step: 0 }),
}));

/** Patch one item of a list in the answers by id. */
export function patchItem<K extends "streams" | "costs" | "capex" | "loans">(
  key: K,
  id: string,
  patch: Partial<SetupAnswers[K][number]>,
) {
  return (a: SetupAnswers): SetupAnswers => ({
    ...a,
    [key]: (a[key] as { id: string }[]).map((i) => (i.id === id ? { ...i, ...patch } : i)),
  });
}
