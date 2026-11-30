-- QimahLabs admin panel: who is an admin, and admin-only read/manage functions.
-- Run once in Supabase → SQL Editor (after schema.sql). Then make yourself an admin with the
-- last statement in this file (replace the email).

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- No policies: the table is only reached through the functions below.

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;

create or replace function public.admin_assert() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.admin_overview() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_assert();
  return json_build_object(
    'users', (select count(*) from auth.users),
    'confirmed_users', (select count(*) from auth.users where email_confirmed_at is not null),
    'new_users_30d', (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'active_users_30d', (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
    'models', (select count(*) from public.models),
    'models_updated_7d', (select count(*) from public.models where updated_at > now() - interval '7 days'),
    'admins', (select count(*) from public.admins)
  );
end;
$$;

create or replace function public.admin_users()
returns table (id uuid, email text, full_name text, created_at timestamptz, last_sign_in_at timestamptz,
               confirmed boolean, model_count bigint, last_model_at timestamptz, is_admin boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_assert();
  return query
    select u.id, u.email::text, (u.raw_user_meta_data ->> 'full_name')::text, u.created_at, u.last_sign_in_at,
           u.email_confirmed_at is not null,
           (select count(*) from public.models m where m.user_id = u.id),
           (select max(m.updated_at) from public.models m where m.user_id = u.id),
           exists (select 1 from public.admins a where a.user_id = u.id)
    from auth.users u
    order by u.created_at desc;
end;
$$;

create or replace function public.admin_models()
returns table (id uuid, user_id uuid, email text, name text, created_at timestamptz, updated_at timestamptz, size_bytes integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_assert();
  return query
    select m.id, m.user_id, u.email::text, m.name, m.created_at, m.updated_at, pg_column_size(m.data)
    from public.models m join auth.users u on u.id = m.user_id
    order by m.updated_at desc;
end;
$$;

create or replace function public.admin_get_model(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_assert();
  return (select m.data from public.models m where m.id = p_id);
end;
$$;

create or replace function public.admin_delete_model(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_assert();
  delete from public.models m where m.id = p_id;
end;
$$;

create or replace function public.admin_set_admin(p_user uuid, p_admin boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_assert();
  if p_user = (select auth.uid()) and not p_admin then
    raise exception 'You cannot remove your own admin access' using errcode = '42501';
  end if;
  if p_admin then
    insert into public.admins (user_id) values (p_user) on conflict do nothing;
  else
    delete from public.admins a where a.user_id = p_user;
  end if;
end;
$$;

-- Only signed-in users may call these (each one still checks for an admin).
revoke all on function public.is_admin(), public.admin_assert(), public.admin_overview(), public.admin_users(),
  public.admin_models(), public.admin_get_model(uuid), public.admin_delete_model(uuid),
  public.admin_set_admin(uuid, boolean) from public, anon;
grant execute on function public.is_admin(), public.admin_overview(), public.admin_users(), public.admin_models(),
  public.admin_get_model(uuid), public.admin_delete_model(uuid), public.admin_set_admin(uuid, boolean) to authenticated;

-- Make yourself the first admin (sign up on the site first, then run this with your email):
-- insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
