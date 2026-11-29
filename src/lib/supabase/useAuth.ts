"use client";

import type { User } from "@supabase/supabase-js";
import { create } from "zustand";
import { hardNavigate } from "../hardNavigate";
import { getSupabase } from "./client";

interface AuthStore {
  user: User | null;
  /** True once the session has been checked (or accounts are not configured). */
  ready: boolean;
  start: () => () => void;
  signOut: () => Promise<void>;
}

/** Current Supabase user, kept in sync with sign-in / sign-out in any tab. */
export const useAuth = create<AuthStore>()((set) => ({
  user: null,
  ready: false,
  start: () => {
    const sb = getSupabase();
    if (!sb) {
      set({ ready: true });
      return () => {};
    }
    sb.auth.getUser().then(({ data }) => set({ user: data.user, ready: true }));
    const { data } = sb.auth.onAuthStateChange((_event, session) => set({ user: session?.user ?? null, ready: true }));
    return () => data.subscription.unsubscribe();
  },
  signOut: async () => {
    await getSupabase()?.auth.signOut();
    set({ user: null });
    hardNavigate("/login");
  },
}));
