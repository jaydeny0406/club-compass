-- Cross-cutting checks: least-privilege grants, RLS everywhere, and audit stamping.
begin;
select plan(9);
select tests.setup();

-- ---------------------------------------------------------------- grants
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every table in public has row level security enabled');

select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'execute') $$,
  'anonymous visitors cannot call any app function');

select results_eq(
  $$ select p.proname::text collate "default" from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
     order by 1 $$,
  $$ values ('assign_activity_editor'::text), ('change_event_day'::text), ('change_school_year'::text), ('check_delete_activity'::text), ('check_staff_invitation'::text),
     ('claim_import_items'::text), ('claim_school_memberships'::text),
     ('create_activity_draft'::text), ('create_staff_invitation'::text), ('delete_activity'::text), ('finish_import_items'::text),
     ('fix_teacher_email'::text), ('remove_directory_import'::text), ('retire_activity_type'::text), ('retire_category'::text), ('send_interest'::text),
     ('set_activity_categories'::text), ('set_activity_saved'::text), ('set_import_item_target'::text), ('skip_event_day'::text),
     ('skip_import_items'::text), ('start_school_year'::text), ('withdraw_interest'::text) $$,
  'signed-in users can call only the app RPCs listed here');

select is_empty(
  $$ select table_name, privilege_type from information_schema.role_table_grants
     where grantee = 'anon' and table_schema = 'public' $$,
  'anon has no table-level privileges');

select results_eq(
  $$ select column_name::text collate "default" from information_schema.column_privileges
     where grantee = 'anon' and table_schema = 'public' order by 1 $$,
  $$ values ('id'::text), ('name'::text), ('slug'::text), ('timezone'::text) $$,
  'anon can read only public school directory columns');

-- ---------------------------------------------------------------- audit stamping
select tests.act_as('10000000-0000-4000-8000-000000000005');
insert into public.activities (school_id, slug, name, activity_type_id, created_by)
  select '00000000-0000-4000-a000-000000000001', 'stamp-test', 'Stamp test', id, '10000000-0000-4000-8000-000000000001'
  from public.activity_types where school_id = '00000000-0000-4000-a000-000000000001' and code = 'CLUB';
reset role;
select is((select created_by from public.activities where slug = 'stamp-test'),
  '10000000-0000-4000-8000-000000000005'::uuid, 'created_by records the real creator, not a value the caller sent');

-- ---------------------------------------------------------------- profile inserts start as drafts
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok(
  $$ insert into public.activity_profiles (school_id, activity_id, academic_year_id, status)
     select '00000000-0000-4000-a000-000000000001', id, '00000000-0000-4000-b000-000000000002', 'PUBLISHED'
     from public.activities where slug = 'stamp-test' $$,
  '42501', null, 'a profile cannot be inserted already published (skipping required answers)');
select lives_ok(
  $$ insert into public.activity_profiles (school_id, activity_id, academic_year_id, status)
     select '00000000-0000-4000-a000-000000000001', id, '00000000-0000-4000-b000-000000000002', 'DRAFT'
     from public.activities where slug = 'stamp-test' $$,
  'an admin can create a next-year draft profile');
select throws_ok(
  $$ insert into public.activity_profiles (school_id, activity_id, academic_year_id, status)
     select '00000000-0000-4000-a000-000000000001', id, '00000000-0000-4000-b000-000000000003', 'DRAFT'
     from public.activities where slug = 'stamp-test' $$,
  '23503', null, 'a profile cannot use another school''s academic year');

select * from finish();
rollback;
