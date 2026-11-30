-- RLS / membership assertions. Runs as superuser, impersonates roles via SET ROLE.
\set ON_ERROR_STOP 1
\o /dev/null
\set A '''aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'''
\set B '''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'''
\set C '''cccccccc-cccc-4ccc-8ccc-cccccccccccc'''

insert into auth.users (id) values (:A), (:B), (:C);
update marathon_private.settings set group_code = 'Gluehwein2026' where id = 1;

-- helper: run SQL as a given user, expect it to FAIL
create or replace function pg_temp.expect_fail(uid text, stmt text, label text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, true);
  begin
    execute 'set local role authenticated';
    execute stmt;
    raise exception 'TEST FAILED (expected error): %', label;
  exception when others then
    if sqlerrm like 'TEST FAILED%' then raise; end if;
    raise notice 'ok  – % (% )', label, sqlerrm;
  end;
  execute 'reset role';
end $$;

create or replace function pg_temp.expect_count(uid text, query text, expected int, label text) returns void language plpgsql as $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', uid, true);
  execute 'set local role authenticated';
  execute 'select count(*) from (' || query || ') q' into n;
  execute 'reset role';
  if n <> expected then raise exception 'TEST FAILED: % (got %, expected %)', label, n, expected; end if;
  raise notice 'ok  – % (=%)', label, n;
end $$;

create or replace function pg_temp.exec_as(uid text, stmt text, label text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, true);
  execute 'set local role authenticated';
  execute stmt;
  execute 'reset role';
  raise notice 'ok  – %', label;
end $$;

begin;
-- ── joining ──
select pg_temp.expect_fail(:A, $q$select marathon.join_group('wrong', 'Anna', '🎅', '#e63946')$q$, 'join with bad code fails');
select pg_temp.expect_fail(:A, $q$insert into marathon.profiles (id, display_name) values (auth.uid(), 'Sneaky')$q$, 'direct profile insert is blocked');
select pg_temp.exec_as(:A, $q$select marathon.join_group(' gluehwein2026 ', 'Anna', '🦌', '#2bb673')$q$, 'A joins with good code (case/space-insensitive)');
select pg_temp.exec_as(:B, $q$select marathon.join_group('Gluehwein2026', 'Ben', '⛄', '#3a86ff')$q$, 'B joins');
select pg_temp.exec_as(:A, $q$select marathon.join_group('Gluehwein2026', 'Anna B.', '🦌', '#2bb673')$q$, 're-join updates own profile');
select pg_temp.expect_count(:A, $q$select 1 from marathon.profiles where display_name = 'Anna B.'$q$, 1, 'profile updated on re-join');

-- ── non-member C sees nothing ──
select pg_temp.expect_count(:C, 'select 1 from marathon.stops', 0, 'non-member cannot read stops');
select pg_temp.expect_count(:C, 'select 1 from marathon.profiles', 0, 'non-member cannot read profiles');
select pg_temp.expect_fail(:C, $q$insert into marathon.locations (user_id, lat, lng) values (auth.uid(), 48.1, 11.5)$q$, 'non-member cannot share location');

-- ── members read ──
select pg_temp.expect_count(:A, 'select 1 from marathon.stops', 9, 'member reads all 9 stops');
select pg_temp.expect_count(:A, 'select 1 from marathon.profiles', 2, 'member reads all profiles');

-- ── checklist ──
select pg_temp.exec_as(:A, $q$insert into marathon.checklist_entries (id, user_id, stop_id, kind) values ('11111111-1111-4111-8111-111111111111', auth.uid(), 1, 'gluehwein')$q$, 'A logs Glühwein at stop 1');
select pg_temp.expect_fail(:A, $q$insert into marathon.checklist_entries (user_id, stop_id, kind) values (auth.uid(), 1, 'gluehwein')$q$, 'second Glühwein at same stop rejected');
select pg_temp.exec_as(:A, $q$insert into marathon.checklist_entries (id, user_id, stop_id, kind) values ('11111111-1111-4111-8111-111111111111', auth.uid(), 1, 'gluehwein') on conflict (id) do nothing$q$, 'idempotent retry (same id) is a no-op');
select pg_temp.exec_as(:A, $q$insert into marathon.checklist_entries (user_id, stop_id, kind, label) values (auth.uid(), null, 'treat', 'Maroni')$q$, 'A logs treat on the way');
select pg_temp.expect_fail(:A, $q$insert into marathon.checklist_entries (user_id, stop_id, kind) values (auth.uid(), null, 'gluehwein')$q$, 'Glühwein without stop rejected');
select pg_temp.expect_fail(:A, $q$insert into marathon.checklist_entries (user_id, stop_id, kind) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 2, 'gluehwein')$q$, 'A cannot insert entry for B');
select pg_temp.exec_as(:B, $q$insert into marathon.checklist_entries (id, user_id, stop_id, kind) values ('22222222-2222-4222-8222-222222222222', auth.uid(), 1, 'gluehwein')$q$, 'B logs Glühwein');
select pg_temp.expect_count(:A, 'select 1 from marathon.checklist_entries', 3, 'A sees everyone''s entries');
select pg_temp.exec_as(:A, $q$delete from marathon.checklist_entries where id = '22222222-2222-4222-8222-222222222222'$q$, 'A tries deleting B''s entry');
select pg_temp.expect_count(:B, $q$select 1 from marathon.checklist_entries where id = '22222222-2222-4222-8222-222222222222'$q$, 1, '… and B''s entry survives');
select pg_temp.exec_as(:A, $q$delete from marathon.checklist_entries where id = '11111111-1111-4111-8111-111111111111'$q$, 'A deletes own entry');
select pg_temp.expect_count(:A, $q$select 1 from marathon.checklist_entries where id = '11111111-1111-4111-8111-111111111111'$q$, 0, '… and it is gone');
select pg_temp.exec_as(:A, $q$update marathon.checklist_entries set user_id = auth.uid(), label = 'stolen' where id = '22222222-2222-4222-8222-222222222222'$q$, 'A tries to take over B''s entry');
select pg_temp.expect_count(:B, $q$select 1 from marathon.checklist_entries where id = '22222222-2222-4222-8222-222222222222' and user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' and label is null$q$, 1, '… and it is unchanged');
select pg_temp.exec_as(:A, $q$update marathon.profiles set display_name = 'hacked' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$q$, 'A tries renaming B');
select pg_temp.expect_count(:A, $q$select 1 from marathon.profiles where display_name = 'Ben'$q$, 1, '… and B keeps their name');

-- ── locations ──
select pg_temp.exec_as(:A, $q$insert into marathon.locations (user_id, lat, lng, accuracy) values (auth.uid(), 48.137, 11.575, 12) on conflict (user_id) do update set lat = excluded.lat$q$, 'A upserts own location');
select pg_temp.expect_fail(:A, $q$insert into marathon.locations (user_id, lat, lng) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 48.1, 11.5)$q$, 'A cannot write B''s location');
select pg_temp.expect_count(:B, 'select 1 from marathon.locations', 1, 'B sees A''s location');
select pg_temp.expect_count(:C, 'select 1 from marathon.locations', 0, 'non-member cannot see locations');

-- ── photos table + storage ──
select pg_temp.exec_as(:A, $q$insert into marathon.photos (id, user_id, stop_id, storage_path) values ('33333333-3333-4333-8333-333333333333', auth.uid(), 5, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/33333333-3333-4333-8333-333333333333.jpg')$q$, 'A adds photo row');
select pg_temp.expect_fail(:A, $q$insert into marathon.photos (user_id, storage_path) values (auth.uid(), 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/x.jpg')$q$, 'photo row path must be in own folder');
select pg_temp.exec_as(:A, $q$insert into storage.objects (bucket_id, name) values ('marathon-photos', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/33333333-3333-4333-8333-333333333333.jpg')$q$, 'A uploads into own folder');
select pg_temp.expect_fail(:A, $q$insert into storage.objects (bucket_id, name) values ('marathon-photos', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/evil.jpg')$q$, 'A cannot upload into B''s folder');
select pg_temp.expect_fail(:C, $q$insert into storage.objects (bucket_id, name) values ('marathon-photos', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc/x.jpg')$q$, 'non-member cannot upload');
select pg_temp.expect_count(:B, $q$select 1 from storage.objects where bucket_id = 'marathon-photos'$q$, 1, 'B can read A''s photo object');
select pg_temp.expect_count(:C, $q$select 1 from storage.objects where bucket_id = 'marathon-photos'$q$, 0, 'non-member cannot read photo objects');
select pg_temp.exec_as(:B, $q$delete from storage.objects where bucket_id = 'marathon-photos'$q$, 'B tries deleting A''s object');
select pg_temp.expect_count(:A, $q$select 1 from storage.objects where bucket_id = 'marathon-photos'$q$, 1, '… and it survives');

-- ── anon role is locked out ──
do $$ begin
  set local role anon;
  begin
    perform 1 from marathon.stops;
    raise exception 'TEST FAILED: anon can read stops';
  exception when insufficient_privilege then raise notice 'ok  – anon has no table access';
  end;
  reset role;
end $$;

-- ── realtime publication ──
do $$ declare n int; begin
  select count(*) into n from pg_publication_tables where pubname = 'supabase_realtime'
    and tablename in ('profiles', 'checklist_entries', 'locations', 'photos');
  if n <> 4 then raise exception 'TEST FAILED: realtime publication has % of 4 tables', n; end if;
  raise notice 'ok  – realtime publication includes 4 tables';
end $$;
rollback;

\echo ALL RLS TESTS PASSED
