"use client";

import { getSupabase } from "./supabase/client";

/** Admin-only reads and actions. Every call is checked by the database (public.is_admin()). */

export interface AdminOverview {
  users: number;
  confirmed_users: number;
  new_users_30d: number;
  active_users_30d: number;
  models: number;
  models_updated_7d: number;
  admins: number;
}

export interface AdminUser {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  confirmed: boolean;
  model_count: number;
  last_model_at: string | null;
  is_admin: boolean;
}

export interface AdminModel {
  id: string;
  user_id: string;
  email: string;
  name: string;
  created_at: string;
  updated_at: string;
  size_bytes: number;
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<Result<T>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: "Accounts are not configured" };
  const { data, error } = await sb.rpc(fn, args);
  return error ? { ok: false, error: error.message } : { ok: true, data: data as T };
}

export const checkIsAdmin = () => rpc<boolean>("is_admin");
export const adminOverview = () => rpc<AdminOverview>("admin_overview");
export const adminUsers = () => rpc<AdminUser[]>("admin_users");
export const adminModels = () => rpc<AdminModel[]>("admin_models");
export const adminGetModel = (id: string) => rpc<unknown>("admin_get_model", { p_id: id });
export const adminDeleteModel = (id: string) => rpc<null>("admin_delete_model", { p_id: id });
export const adminSetAdmin = (userId: string, admin: boolean) => rpc<null>("admin_set_admin", { p_user: userId, p_admin: admin });
