import { create } from "zustand";

/** UI-only state for the AI co-pilot (kept out of the model store so it never enters undo history). */

export type NoteStatus = "pending" | "error" | "skipped";

interface CopilotStore {
  /** null = unknown yet; false = server has no ANTHROPIC_API_KEY. */
  aiAvailable: boolean | null;
  noteStatus: Record<string, NoteStatus>;
  setAvailable: (available: boolean) => void;
  setNoteStatus: (entryId: string, status: NoteStatus | null) => void;
}

export const useCopilotStore = create<CopilotStore>()((set) => ({
  aiAvailable: null,
  noteStatus: {},
  setAvailable: (aiAvailable) => set({ aiAvailable }),
  setNoteStatus: (entryId, status) =>
    set((s) => {
      const noteStatus = { ...s.noteStatus };
      if (status) noteStatus[entryId] = status;
      else delete noteStatus[entryId];
      return { noteStatus };
    }),
}));
