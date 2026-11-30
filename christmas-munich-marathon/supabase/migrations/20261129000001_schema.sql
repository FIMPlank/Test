-- Christmas Munich Marathon · core schema, RLS, realtime
-- Everything lives in its own schema `marathon` (+ `marathon_private` for the group code),
-- so it stays separate from other apps in the same Supabase project.
-- The `marathon` schema must be listed under Project Settings → Data API → Exposed schemas.
-- Membership model: anonymous Supabase auth + group code checked server-side
-- in join_group(). Only users with a row in marathon.profiles are "members".

-- ───────────────────────── private config ─────────────────────────
create schema if not exists marathon;
grant usage on schema marathon to authenticated, service_role;

create schema if not exists marathon_private;
revoke all on schema marathon_private from public;

create table if not exists marathon_private.settings (
  id int primary key default 1 check (id = 1),
  -- NULL means nobody can join until you set it (see supabase/set_group_code.sql)
  group_code text
);
insert into marathon_private.settings (id, group_code) values (1, null) on conflict (id) do nothing;
revoke all on marathon_private.settings from public;

-- ───────────────────────── tables ─────────────────────────
create table if not exists marathon.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  emoji text not null default '🎅' check (char_length(emoji) between 1 and 16),
  color text not null default '#e63946' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now()
);

create table if not exists marathon.stops (
  id int primary key,
  "order" int not null unique,
  name text not null,
  subtitle text,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  radius_m int not null default 75 check (radius_m between 10 and 1000)
);

create table if not exists marathon.checklist_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references marathon.profiles (id) on delete cascade,
  stop_id int references marathon.stops (id) on delete set null,
  kind text not null check (kind in ('gluehwein', 'treat', 'checkin')),
  label text check (label is null or char_length(label) <= 60),
  created_at timestamptz not null default now(),
  -- Glühwein and check-ins always belong to a stop; treats may be "on the way"
  constraint checklist_stop_required check (kind = 'treat' or stop_id is not null)
);
-- one Glühwein and one check-in per person per stop
create unique index if not exists checklist_one_per_stop
  on marathon.checklist_entries (user_id, stop_id, kind)
  where kind in ('gluehwein', 'checkin');
create index if not exists checklist_user_idx on marathon.checklist_entries (user_id);

create table if not exists marathon.locations (
  user_id uuid primary key default auth.uid() references marathon.profiles (id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy double precision check (accuracy is null or accuracy >= 0),
  updated_at timestamptz not null default now(),
  regroup_at timestamptz
);

create table if not exists marathon.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references marathon.profiles (id) on delete cascade,
  stop_id int references marathon.stops (id) on delete set null,
  storage_path text not null unique,
  caption text check (caption is null or char_length(caption) <= 200),
  width int check (width is null or width > 0),
  height int check (height is null or height > 0),
  created_at timestamptz not null default now(),
  -- objects live in the uploader's own folder: <user_id>/<photo_id>.jpg
  constraint photos_path_in_own_folder check (storage_path like user_id::text || '/%')
);
create index if not exists photos_created_idx on marathon.photos (created_at desc);

-- server clock for location freshness (phones' clocks drift)
create or replace function marathon_private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists locations_touch on marathon.locations;
create trigger locations_touch before insert or update on marathon.locations
  for each row execute function marathon_private.touch_updated_at();

-- ───────────────────────── membership functions ─────────────────────────
create or replace function marathon.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from marathon.profiles p where p.id = auth.uid());
$$;

create or replace function marathon.join_group(
  p_code text,
  p_display_name text,
  p_emoji text default '🎅',
  p_color text default '#e63946'
) returns marathon.profiles
language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
  v_uid uuid := auth.uid();
  v_profile marathon.profiles;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select s.group_code into v_code from marathon_private.settings s where s.id = 1;
  if v_code is null or lower(btrim(coalesce(p_code, ''))) <> lower(btrim(v_code)) then
    raise exception 'bad_code' using errcode = 'P0001', hint = 'Wrong group code';
  end if;
  insert into marathon.profiles (id, display_name, emoji, color)
  values (v_uid, btrim(p_display_name), coalesce(p_emoji, '🎅'), coalesce(p_color, '#e63946'))
  on conflict (id) do update
    set display_name = excluded.display_name, emoji = excluded.emoji, color = excluded.color
  returning * into v_profile;
  return v_profile;
end $$;

revoke all on function marathon.join_group(text, text, text, text) from public, anon;
grant execute on function marathon.join_group(text, text, text, text) to authenticated;
revoke all on function marathon.is_member() from public, anon;
grant execute on function marathon.is_member() to authenticated;

-- ───────────────────────── privileges ─────────────────────────
revoke all on marathon.profiles, marathon.stops, marathon.checklist_entries, marathon.locations, marathon.photos from anon;
grant select, update on marathon.profiles to authenticated;
grant select on marathon.stops to authenticated;
grant select, insert, update, delete on marathon.checklist_entries, marathon.locations, marathon.photos to authenticated;

-- ───────────────────────── RLS ─────────────────────────
alter table marathon.profiles enable row level security;
alter table marathon.stops enable row level security;
alter table marathon.checklist_entries enable row level security;
alter table marathon.locations enable row level security;
alter table marathon.photos enable row level security;

-- profiles: members read all; update only own; insert ONLY via join_group()
drop policy if exists "profiles: members read" on marathon.profiles;
create policy "profiles: members read" on marathon.profiles
  for select to authenticated using (marathon.is_member());
drop policy if exists "profiles: update own" on marathon.profiles;
create policy "profiles: update own" on marathon.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- stops: read-only for members
drop policy if exists "stops: members read" on marathon.stops;
create policy "stops: members read" on marathon.stops
  for select to authenticated using (marathon.is_member());

-- checklist_entries / locations / photos: members read all, write only own rows
do $$
declare t text;
begin
  foreach t in array array['checklist_entries', 'locations', 'photos'] loop
    execute format('drop policy if exists "%1$s: members read" on marathon.%1$I', t);
    execute format('create policy "%1$s: members read" on marathon.%1$I for select to authenticated using (marathon.is_member())', t);
    execute format('drop policy if exists "%1$s: insert own" on marathon.%1$I', t);
    execute format('create policy "%1$s: insert own" on marathon.%1$I for insert to authenticated with check (user_id = auth.uid() and marathon.is_member())', t);
    execute format('drop policy if exists "%1$s: update own" on marathon.%1$I', t);
    execute format('create policy "%1$s: update own" on marathon.%1$I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop policy if exists "%1$s: delete own" on marathon.%1$I', t);
    execute format('create policy "%1$s: delete own" on marathon.%1$I for delete to authenticated using (user_id = auth.uid())', t);
  end loop;
end $$;

-- ───────────────────────── realtime ─────────────────────────
alter table marathon.checklist_entries replica identity full;
alter table marathon.locations replica identity full;
alter table marathon.photos replica identity full;
alter table marathon.profiles replica identity full;

do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise notice 'publication supabase_realtime missing – skipping realtime setup';
    return;
  end if;
  foreach t in array array['profiles', 'checklist_entries', 'locations', 'photos'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'marathon' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table marathon.%I', t);
    end if;
  end loop;
end $$;
