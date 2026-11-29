"use client";

import { useEffect } from "react";
import { loadLocalModel, loadLocalSetup, saveModelLocally, saveSetupLocally } from "@/lib/persistence";
import { useModelStore } from "@/store/useModelStore";
import { useSetupStore } from "@/store/useSetupStore";
import { useUiStore } from "@/store/useUiStore";

/**
 * Restores the last session's model and setup answers after the first render (so the server
 * and client render the same HTML), then saves every change, debounced.
 */
export function usePersistence() {
  useEffect(() => {
    const model = loadLocalModel();
    if (model) {
      useModelStore.getState().restoreModel(model);
      useUiStore.getState().setPage("dashboard"); // returning user: straight back to their model
    }
    const setup = loadLocalSetup();
    if (setup) useSetupStore.setState({ answers: setup.answers, step: setup.step });

    let modelTimer: ReturnType<typeof setTimeout> | undefined;
    let setupTimer: ReturnType<typeof setTimeout> | undefined;
    const unsubModel = useModelStore.subscribe((s, prev) => {
      if (s.state === prev.state) return;
      clearTimeout(modelTimer);
      modelTimer = setTimeout(() => saveModelLocally(s.state), 400);
    });
    const unsubSetup = useSetupStore.subscribe((s) => {
      clearTimeout(setupTimer);
      setupTimer = setTimeout(() => saveSetupLocally(s.answers, s.step), 400);
    });
    return () => {
      unsubModel();
      unsubSetup();
      clearTimeout(modelTimer);
      clearTimeout(setupTimer);
    };
  }, []);
}
