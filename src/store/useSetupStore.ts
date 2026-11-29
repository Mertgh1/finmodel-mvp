import { create } from "zustand";
import type { SetupAnswers } from "@/setup/answers";
import { emptyAnswers } from "@/setup/defaults";

/** The guided-setup questionnaire: answers survive moving between steps and pages. */

export const SETUP_STEPS = ["Business", "Units", "Revenue", "Costs", "Payroll", "Assets & funding", "Cash & tax", "Review"] as const;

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

type ListKey = "units" | "streams" | "costs" | "roles" | "assets" | "loans";

/** Patch one item of a list in the answers by id. */
export function patchItem<K extends ListKey>(key: K, id: string, patch: Partial<SetupAnswers[K][number]>) {
  return (a: SetupAnswers): SetupAnswers => ({
    ...a,
    [key]: (a[key] as { id: string }[]).map((i) => (i.id === id ? { ...i, ...patch } : i)),
  });
}

/** Remove one item of a list in the answers by id. */
export function removeItem<K extends ListKey>(key: K, id: string) {
  return (a: SetupAnswers): SetupAnswers => ({ ...a, [key]: (a[key] as { id: string }[]).filter((i) => i.id !== id) });
}
