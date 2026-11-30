import { create } from "zustand";

/** Pages, grouped as they appear in the sidebar. */
export const PAGE_GROUPS = [
  { label: "Overview", pages: [{ id: "dashboard", label: "Dashboard" }] },
  {
    label: "Build",
    pages: [
      { id: "setup", label: "Guided setup" },
      { id: "units", label: "Business units" },
      { id: "revenue", label: "Revenue drivers" },
      { id: "costs", label: "Costs" },
      { id: "payroll", label: "Payroll" },
      { id: "assets", label: "Assets" },
      { id: "financing", label: "Financing & settings" },
    ],
  },
  {
    label: "Results",
    pages: [
      { id: "statements", label: "Financial statements" },
      { id: "sheet", label: "Model sheet" },
      { id: "cash", label: "Cash monitor" },
      { id: "scenarios", label: "Scenarios" },
      { id: "analysis", label: "Analysis & review" },
      { id: "history", label: "Change history" },
    ],
  },
] as const;

export type PageId = (typeof PAGE_GROUPS)[number]["pages"][number]["id"];
export const PAGES = PAGE_GROUPS.flatMap((g) => g.pages as readonly { id: PageId; label: string }[]);

interface UiStore {
  page: PageId;
  setPage: (page: PageId) => void;
  /** Import dialog: closed (null) or open, optionally focused on one list. */
  importFocus: string | null;
  openImport: (focus?: string) => void;
  closeImport: () => void;
}

export const useUiStore = create<UiStore>()((set) => ({
  page: "setup",
  setPage: (page) => set({ page }),
  importFocus: null,
  openImport: (focus = "all") => set({ importFocus: focus }),
  closeImport: () => set({ importFocus: null }),
}));
