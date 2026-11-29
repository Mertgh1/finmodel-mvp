"use client";

import { create } from "zustand";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { createModel, deleteModel, listModels, loadModel, saveModel, type CloudModelMeta } from "@/lib/cloudModels";
import type { ModelState } from "@/types/model";
import { useModelStore } from "./useModelStore";

const LAST_KEY = "qimah.lastModel";
const remember = (id: string) => { try { globalThis.localStorage?.setItem(LAST_KEY, id); } catch { /* unavailable */ } };
const recall = () => { try { return globalThis.localStorage?.getItem(LAST_KEY) ?? null; } catch { return null; } };

export type SaveStatus = "idle" | "loading" | "saving" | "saved" | "error";

interface CloudStore {
  models: CloudModelMeta[];
  currentId: string | null;
  status: SaveStatus;
  error: string | null;
  /** True while a model is being swapped in, so the swap itself isn't saved back. */
  switching: boolean;
  init: (fallback: ModelState) => Promise<void>;
  open: (id: string) => Promise<void>;
  create: (state?: ModelState) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
  save: (state: ModelState) => Promise<void>;
  refresh: () => Promise<void>;
}

/** The signed-in user's saved models and the one being edited. */
export const useCloudStore = create<CloudStore>()((set, get) => ({
  models: [],
  currentId: null,
  status: "idle",
  error: null,
  switching: false,

  refresh: async () => {
    const res = await listModels();
    if (res.ok) set({ models: res.data });
  },

  init: async (fallback) => {
    set({ status: "loading", error: null });
    const res = await listModels();
    if (!res.ok) return set({ status: "error", error: res.error });
    if (res.data.length === 0) {
      await get().create(fallback);
      return;
    }
    set({ models: res.data });
    const last = recall();
    await get().open(res.data.some((m) => m.id === last) ? last! : res.data[0].id);
  },

  open: async (id) => {
    set({ status: "loading", error: null });
    const res = await loadModel(id);
    if (!res.ok) return set({ status: "error", error: res.error });
    set({ switching: true });
    useModelStore.getState().restoreModel(res.data);
    set({ switching: false, currentId: id, status: "saved" });
    remember(id);
  },

  create: async (state = { ...DEFAULT_MODEL_STATE, business: { name: "New model", description: "" } }) => {
    set({ status: "saving", error: null });
    const res = await createModel(state);
    if (!res.ok) {
      set({ status: "error", error: res.error });
      return false;
    }
    set({ switching: true });
    useModelStore.getState().restoreModel(state);
    set((s) => ({ switching: false, currentId: res.data.id, models: [res.data, ...s.models], status: "saved" }));
    remember(res.data.id);
    return true;
  },

  remove: async (id) => {
    const res = await deleteModel(id);
    if (!res.ok) return set({ status: "error", error: res.error });
    const models = get().models.filter((m) => m.id !== id);
    set({ models });
    if (get().currentId === id) {
      if (models.length) await get().open(models[0].id);
      else await get().create();
    }
  },

  save: async (state) => {
    const id = get().currentId;
    if (!id) return;
    set({ status: "saving" });
    const res = await saveModel(id, state);
    if (!res.ok) return set({ status: "error", error: res.error });
    const name = state.business.name.trim() || "Untitled model";
    set((s) => ({
      status: "saved",
      error: null,
      models: [{ id, name, updatedAt: res.data }, ...s.models.filter((m) => m.id !== id)],
    }));
  },
}));
