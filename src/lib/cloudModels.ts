"use client";

import { migrateModel } from "@/types/migrate";
import type { ModelState } from "@/types/model";
import { getSupabase } from "./supabase/client";

/** A saved model in the user's account (rows are private to the owner via row-level security). */
export interface CloudModelMeta {
  id: string;
  name: string;
  updatedAt: string;
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const fail = (error: unknown): { ok: false; error: string } =>
  ({ ok: false, error: error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String(error.message) : "Unexpected error" });

const nameOf = (s: ModelState) => s.business.name.trim() || "Untitled model";

export async function listModels(): Promise<Result<CloudModelMeta[]>> {
  const sb = getSupabase();
  if (!sb) return fail("Accounts are not configured");
  const { data, error } = await sb.from("models").select("id,name,updated_at").order("updated_at", { ascending: false });
  if (error) return fail(error);
  return { ok: true, data: data.map((r) => ({ id: r.id as string, name: r.name as string, updatedAt: r.updated_at as string })) };
}

export async function createModel(state: ModelState, name = nameOf(state)): Promise<Result<CloudModelMeta>> {
  const sb = getSupabase();
  if (!sb) return fail("Accounts are not configured");
  const { data, error } = await sb.from("models").insert({ name, data: state }).select("id,name,updated_at").single();
  if (error) return fail(error);
  return { ok: true, data: { id: data.id, name: data.name, updatedAt: data.updated_at } };
}

export async function loadModel(id: string): Promise<Result<ModelState>> {
  const sb = getSupabase();
  if (!sb) return fail("Accounts are not configured");
  const { data, error } = await sb.from("models").select("data").eq("id", id).single();
  if (error) return fail(error);
  const state = migrateModel(data.data);
  return state ? { ok: true, data: state } : fail("This saved model could not be read");
}

export async function saveModel(id: string, state: ModelState): Promise<Result<string>> {
  const sb = getSupabase();
  if (!sb) return fail("Accounts are not configured");
  const { data, error } = await sb.from("models").update({ data: state, name: nameOf(state) }).eq("id", id).select("updated_at").single();
  if (error) return fail(error);
  return { ok: true, data: data.updated_at as string };
}

export async function deleteModel(id: string): Promise<Result<null>> {
  const sb = getSupabase();
  if (!sb) return fail("Accounts are not configured");
  const { error } = await sb.from("models").delete().eq("id", id);
  return error ? fail(error) : { ok: true, data: null };
}
