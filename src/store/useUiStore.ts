import { create } from "zustand";

/** Top-level pages, in the order a user works through them. */
export const PAGES = [
  { id: "setup", label: "1 · Brief & setup" },
  { id: "build", label: "2 · Build the model" },
  { id: "scenarios", label: "3 · Scenarios" },
  { id: "analysis", label: "4 · Analysis & review" },
] as const;
export type PageId = (typeof PAGES)[number]["id"];

interface UiStore {
  page: PageId;
  setPage: (page: PageId) => void;
}

export const useUiStore = create<UiStore>()((set) => ({
  page: "setup",
  setPage: (page) => set({ page }),
}));
