"use client";

import { useEffect } from "react";
import { useAuth } from "@/lib/supabase/useAuth";
import { useCloudStore } from "@/store/useCloudStore";
import { useModelStore } from "@/store/useModelStore";

/** Signed in: open the user's last model and save every change to their account (debounced). */
export function useCloudSync() {
  const userId = useAuth((s) => s.user?.id ?? null);
  useEffect(() => {
    if (!userId) return;
    // Wait a tick so a locally cached model (restored on mount) can seed a first-time account.
    const start = setTimeout(() => useCloudStore.getState().init(useModelStore.getState().state), 0);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsub = useModelStore.subscribe((s, prev) => {
      if (s.state === prev.state || useCloudStore.getState().switching) return;
      clearTimeout(timer);
      timer = setTimeout(() => useCloudStore.getState().save(s.state), 1200);
    });
    const flush = () => {
      if (timer) useCloudStore.getState().save(useModelStore.getState().state);
    };
    window.addEventListener("beforeunload", flush);
    return () => {
      clearTimeout(start);
      clearTimeout(timer);
      unsub();
      window.removeEventListener("beforeunload", flush);
    };
  }, [userId]);
}
