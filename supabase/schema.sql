-- Pouchless sync schema (see docs/adr/0003-sync-through-supabase.md and
-- .scratch/sync/spec.md). Run it once in the project's SQL editor; it is safe
-- to run again.
--
-- Every row belongs to the signed-in user: `user_id` defaults to auth.uid(),
-- and Row Level Security lets each user see and write only their own rows.
-- There is no delete policy: a delete is a tombstone (`deleted = true`), which
-- is an update, so it can reach the other devices.
--
-- `updated_at` is the client's timestamp of the change and decides the merge
-- (later wins). `synced_at` is set by the server on every write and is the
-- cursor for "pull what changed since": a device that was offline can push a
-- change whose `updated_at` is older than another device's cursor, but its
-- `synced_at` is always new, so it is never missed.
--
-- Since 30 October 2026 Supabase no longer exposes new tables in `public` to
-- the Data API by default, so the grants below are needed.

-- Sets `synced_at` to the server's time on every insert and update.
create or replace function public.set_synced_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.synced_at := now();
  return new;
end;
$$;

-- Keeps the stored row when an update brings an older change, so a push that
-- lost a race to another device's newer push can't overwrite it. This is the
-- app's merge rule (.scratch/sync/spec.md): the later `updated_at` wins, and a
-- tie goes to a deleted record, then to the incoming row. A skipped update
-- leaves `synced_at` alone too, so no device pulls the row again for nothing.
create or replace function public.keep_newer_record()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.updated_at < old.updated_at
    or (new.updated_at = old.updated_at and old.deleted and not new.deleted) then
    return null;
  end if;
  return new;
end;
$$;

-- The same for `values`, which have no tombstones.
create or replace function public.keep_newer_value()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.updated_at < old.updated_at then
    return null;
  end if;
  return new;
end;
$$;

-- One row per Log.
create table if not exists public.logs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  "timestamp" timestamptz not null,
  deleted boolean not null default false,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- One row per Purchase; `price` is in euro cents.
create table if not exists public.purchases (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  "timestamp" timestamptz not null,
  price integer not null check (price >= 1),
  deleted boolean not null default false,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- One row per user and key: the Plan history and each setting, each merged
-- as a whole value. `values` is a reserved word in SQL, so it is quoted here;
-- the Data API serves it as /rest/v1/values. The app stores `value` as
-- {"value": ...}: a setting cleared to its default is null, and the Data API
-- would store a bare JSON null as SQL NULL.
create table if not exists public."values" (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (key in ('plans', 'dayStart', 'canPrice')),
  value jsonb not null,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  primary key (user_id, key)
);

create index if not exists logs_user_id_synced_at on public.logs (user_id, synced_at);
create index if not exists purchases_user_id_synced_at on public.purchases (user_id, synced_at);
create index if not exists values_user_id_synced_at on public."values" (user_id, synced_at);

-- A row trigger returning null skips the update and every trigger after it.
-- Triggers fire in name order, and "keep" sorts before "set", but returning
-- null stops the update whatever the order.
create or replace trigger logs_keep_newer
  before update on public.logs
  for each row execute function public.keep_newer_record();
create or replace trigger purchases_keep_newer
  before update on public.purchases
  for each row execute function public.keep_newer_record();
create or replace trigger values_keep_newer
  before update on public."values"
  for each row execute function public.keep_newer_value();

create or replace trigger logs_set_synced_at
  before insert or update on public.logs
  for each row execute function public.set_synced_at();
create or replace trigger purchases_set_synced_at
  before insert or update on public.purchases
  for each row execute function public.set_synced_at();
create or replace trigger values_set_synced_at
  before insert or update on public."values"
  for each row execute function public.set_synced_at();

alter table public.logs enable row level security;
alter table public.purchases enable row level security;
alter table public."values" enable row level security;

-- Only signed-in users reach the tables, and never with delete.
revoke all on table public.logs, public.purchases, public."values" from anon, authenticated;
grant select, insert, update on table public.logs, public.purchases, public."values" to authenticated;
revoke execute on function public.set_synced_at(), public.keep_newer_record(),
  public.keep_newer_value() from public, anon, authenticated;

-- `(select auth.uid())` is evaluated once per query rather than per row.
drop policy if exists "Own logs: select" on public.logs;
drop policy if exists "Own logs: insert" on public.logs;
drop policy if exists "Own logs: update" on public.logs;
create policy "Own logs: select" on public.logs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own logs: insert" on public.logs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own logs: update" on public.logs
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Own purchases: select" on public.purchases;
drop policy if exists "Own purchases: insert" on public.purchases;
drop policy if exists "Own purchases: update" on public.purchases;
create policy "Own purchases: select" on public.purchases
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own purchases: insert" on public.purchases
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own purchases: update" on public.purchases
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Own values: select" on public."values";
drop policy if exists "Own values: insert" on public."values";
drop policy if exists "Own values: update" on public."values";
create policy "Own values: select" on public."values"
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own values: insert" on public."values"
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own values: update" on public."values"
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
