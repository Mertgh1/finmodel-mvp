"use client";

import type { User } from "@supabase/supabase-js";
import { create } from "zustand";
import { hardNavigate } from "../hardNavigate";
import { getSupabase } from "./client";

interface AuthStore {
  user: User | null;
  /** Whether the signed-in user is in public.admins (checked by the database). */
  isAdmin: boolean;
  /** True once the session has been checked (or accounts are not configured). */
  ready: boolean;
  start: () => () => void;
  signOut: () => Promise<void>;
}

/** Current Supabase user, kept in sync with sign-in / sign-out in any tab. */
export const useAuth = create<AuthStore>()((set) => ({
  user: null,
  isAdmin: false,
  ready: false,
  start: () => {
    const sb = getSupabase();
    if (!sb) {
      set({ ready: true });
      return () => {};
    }
    const refreshAdmin = (signedIn: boolean) => {
      if (!signedIn) return set({ isAdmin: false });
      void sb.rpc("is_admin").then(({ data }) => set({ isAdmin: data === true }));
    };
    sb.auth.getUser().then(({ data }) => {
      set({ user: data.user, ready: true });
      refreshAdmin(!!data.user);
    });
    const { data } = sb.auth.onAuthStateChange((_event, session) => {
      set({ user: session?.user ?? null, ready: true });
      refreshAdmin(!!session?.user);
    });
    return () => data.subscription.unsubscribe();
  },
  signOut: async () => {
    await getSupabase()?.auth.signOut();
    set({ user: null, isAdmin: false });
    hardNavigate("/login");
  },
}));
