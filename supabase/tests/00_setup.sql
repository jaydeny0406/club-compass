-- Shared pgTAP fixtures. Each test file calls tests.setup() inside its own transaction, so
-- everything here is rolled back when the file finishes.
begin;
select plan(1);

create schema if not exists tests;

-- Creates an auth user with a sign-in identity ('google' by default, or 'email').
create or replace function tests.make_user(p_id uuid, p_email text, p_name text default null, p_provider text default 'google')
returns uuid language plpgsql as $$
begin
  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email, now(),
          jsonb_build_object('full_name', coalesce(p_name, p_email)), now(), now());
  insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  values (p_id::text, p_id, jsonb_build_object('sub', p_id::text, 'email', p_email), p_provider, now(), now());
  return p_id;
end;
$$;

-- Switch the current transaction to act as a signed-in user (RLS applies).
create or replace function tests.act_as(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

create or replace function tests.act_as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end;
$$;

-- Maintenance: the owner of the database, with nobody signed in.
create or replace function tests.act_as_server() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'none', true);
end;
$$;

-- Fixture ids
-- NNHS school 00000000-0000-4000-a000-000000000001, Riverbend ...02 (from seed.sql)
create or replace function tests.setup() returns void language plpgsql as $$
begin
  perform tests.make_user('10000000-0000-4000-8000-000000000001', 'pgtap.student1@stu.naperville203.org', 'Student One');
  perform tests.make_user('10000000-0000-4000-8000-000000000002', 'pgtap.student2@stu.naperville203.org', 'Student Two');
  perform tests.make_user('10000000-0000-4000-8000-000000000003', 'pgtap.sponsor@naperville203.org', 'Assigned Sponsor');
  perform tests.make_user('10000000-0000-4000-8000-000000000004', 'pgtap.teacher@naperville203.org', 'Unassigned Teacher');
  perform tests.make_user('10000000-0000-4000-8000-000000000005', 'pgtap.admin@naperville203.org', 'NNHS Admin');
  perform tests.make_user('10000000-0000-4000-8000-000000000006', 'pgtap.admin@riverbend-hs.test', 'Riverbend Admin');
  perform tests.make_user('10000000-0000-4000-8000-000000000007', 'pgtap.coach@riverbend-hs.test', 'Riverbend Coach');
  perform tests.make_user('10000000-0000-4000-8000-000000000008', 'pgtap.someone@gmail.com', 'Outsider');

  insert into public.school_memberships (school_id, user_id, role) values
    ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000001', 'STUDENT'),
    ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000002', 'STUDENT'),
    ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000003', 'STAFF'),
    ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000004', 'STAFF'),
    ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000005', 'ADMIN'),
    ('00000000-0000-4000-a000-000000000002', '10000000-0000-4000-8000-000000000006', 'ADMIN'),
    ('00000000-0000-4000-a000-000000000002', '10000000-0000-4000-8000-000000000007', 'STAFF');

  -- Sponsor maintains Science Olympiad; Riverbend coach maintains Riverbend Robotics.
  insert into public.activity_staff (activity_id, user_id, school_id, title) values
    ('00000000-0000-4000-c000-000000000001', '10000000-0000-4000-8000-000000000003', '00000000-0000-4000-a000-000000000001', 'Sponsor'),
    ('00000000-0000-4000-c000-000000000101', '10000000-0000-4000-8000-000000000007', '00000000-0000-4000-a000-000000000002', 'Coach');

  -- The tests expect the seeded draft (…0004) and submitted (…0003) activities. Put them back in that
  -- state, inside this transaction only, so a developer's own local edits don't break the tests.
  update public.activity_profiles
  set status = 'DRAFT', summary = null, schedule_notes = null, team_format = 'TEAM',
      submitted_at = null, published_at = null, reviewed_at = null, reviewed_by = null, review_note = null
  where id = '00000000-0000-4000-d000-000000000004';
  delete from public.recurring_meetings where profile_id = '00000000-0000-4000-d000-000000000004';
  update public.activities set name = 'Drama Club', is_retired = false where id = '00000000-0000-4000-c000-000000000004';
  update public.activity_profiles set status = 'SUBMITTED', published_at = null where id = '00000000-0000-4000-d000-000000000003';
end;
$$;

grant usage on schema tests to anon, authenticated;
grant execute on all functions in schema tests to anon, authenticated;

select pass('test helpers compile');
select * from finish();
commit;
