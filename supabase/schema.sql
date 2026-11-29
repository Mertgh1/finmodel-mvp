-- QimahLabs: saved financial models, one row per model, private to its owner.
-- Run once in Supabase → SQL Editor.

create table if not exists public.models (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default 'Untitled model' check (char_length(name) between 1 and 120),
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists models_user_updated_idx on public.models (user_id, updated_at desc);

alter table public.models enable row level security;

drop policy if exists "Users read their own models" on public.models;
create policy "Users read their own models" on public.models
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users create their own models" on public.models;
create policy "Users create their own models" on public.models
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users update their own models" on public.models;
create policy "Users update their own models" on public.models
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete their own models" on public.models;
create policy "Users delete their own models" on public.models
  for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.touch_models_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists models_touch_updated_at on public.models;
create trigger models_touch_updated_at before update on public.models
  for each row execute function public.touch_models_updated_at();
