-- Milestone 1: roles, membership claiming, staff assignment, cross-school isolation.
begin;
select plan(35);
select tests.setup();

-- ---------------------------------------------------------------- membership claiming by domain
select tests.make_user('20000000-0000-4000-8000-000000000001', 'newkid@stu.naperville203.org');
select tests.make_user('20000000-0000-4000-8000-000000000002', 'newteacher@naperville203.org');
select tests.make_user('20000000-0000-4000-8000-000000000003', 'sneaky@stu.naperville203.org.evil.com');
select tests.make_user('20000000-0000-4000-8000-000000000004', 'unverified@stu.naperville203.org');
update auth.users set email_confirmed_at = null where id = '20000000-0000-4000-8000-000000000004';
select tests.make_user('20000000-0000-4000-8000-000000000005', 'password.only@naperville203.org', null, 'email');

select tests.act_as('20000000-0000-4000-8000-000000000001');
select results_eq(
  $$ select school_slug, role::text from public.claim_school_memberships() $$,
  $$ values ('nnhs'::text, 'STUDENT'::text) $$,
  'student domain claims a STUDENT membership');
select results_eq(
  $$ select count(*)::int from public.claim_school_memberships() $$, $$ values (1) $$,
  'claiming twice is idempotent');

select tests.act_as('20000000-0000-4000-8000-000000000002');
select results_eq(
  $$ select school_slug, role::text from public.claim_school_memberships() $$,
  $$ values ('nnhs'::text, 'STAFF'::text) $$,
  'staff domain claims a STAFF membership');

select tests.act_as('20000000-0000-4000-8000-000000000003');
select is_empty($$ select * from public.claim_school_memberships() $$, 'lookalike domain gets nothing');

select tests.act_as('20000000-0000-4000-8000-000000000004');
select is_empty($$ select * from public.claim_school_memberships() $$, 'unverified email gets nothing');

select tests.act_as('10000000-0000-4000-8000-000000000008');
select is_empty($$ select * from public.claim_school_memberships() $$, 'outside domain gets nothing');

select tests.act_as('20000000-0000-4000-8000-000000000005');
select is_empty($$ select * from public.claim_school_memberships() $$,
  'an email/password account never claims a role, even with a school domain');

-- Claiming never changes an existing membership (an admin-deactivated student stays deactivated).
reset role;
update public.school_memberships set is_active = false
  where user_id = '20000000-0000-4000-8000-000000000001';
select tests.act_as('20000000-0000-4000-8000-000000000001');
select results_eq(
  $$ select is_active from public.claim_school_memberships() $$, $$ values (false) $$,
  'claim does not reactivate a deactivated membership');

-- ---------------------------------------------------------------- self-promotion
select tests.act_as('10000000-0000-4000-8000-000000000001');
select throws_ok(
  $$ insert into public.school_memberships (school_id, user_id, role)
     values ('00000000-0000-4000-a000-000000000002', '10000000-0000-4000-8000-000000000001', 'ADMIN') $$,
  '42501', null, 'student cannot create an ADMIN membership');
update public.school_memberships set role = 'ADMIN' where user_id = '10000000-0000-4000-8000-000000000001';
reset role;
select is(
  (select role::text from public.school_memberships where user_id = '10000000-0000-4000-8000-000000000001'),
  'STUDENT', 'student cannot promote themselves');

select tests.act_as('10000000-0000-4000-8000-000000000003');
update public.school_memberships set role = 'ADMIN' where user_id = '10000000-0000-4000-8000-000000000003';
reset role;
select is(
  (select role::text from public.school_memberships where user_id = '10000000-0000-4000-8000-000000000003'),
  'STAFF', 'staff cannot promote themselves');

-- ---------------------------------------------------------------- visibility
select tests.act_as('10000000-0000-4000-8000-000000000001');
select results_eq($$ select count(*)::int from public.school_memberships $$, $$ values (1) $$,
  'student sees only their own membership');
select results_eq($$ select count(*)::int from public.user_profiles $$, $$ values (1) $$,
  'student sees only their own user profile');
select is_empty($$ select 1 from public.activities where school_id = '00000000-0000-4000-a000-000000000002' $$,
  'NNHS student cannot read Riverbend activities');
select is_empty($$ select 1 from public.academic_years where school_id = '00000000-0000-4000-a000-000000000002' $$,
  'NNHS student cannot read Riverbend academic years');
select is_empty($$ select 1 from public.activity_staff $$, 'student cannot read staff assignments');

select tests.act_as('10000000-0000-4000-8000-000000000005');
select ok((select count(*) from public.school_memberships) >= 5, 'NNHS admin sees NNHS memberships');
select is_empty($$ select 1 from public.school_memberships where school_id = '00000000-0000-4000-a000-000000000002' $$,
  'NNHS admin cannot read Riverbend memberships');
select is_empty($$ select 1 from public.user_profiles where id = '10000000-0000-4000-8000-000000000006' $$,
  'NNHS admin cannot read a Riverbend-only user profile');

select tests.act_as_anon();
select results_eq($$ select count(*)::int from public.schools $$, $$ values (2) $$, 'anon can list schools');
select throws_ok($$ select student_email_domains from public.schools $$, '42501', null,
  'anon cannot read school settings columns');
select throws_ok($$ select * from public.activities $$, '42501', null, 'anon cannot read activities');

-- ---------------------------------------------------------------- editing activities
select tests.act_as('10000000-0000-4000-8000-000000000003');
update public.activities set tags = '{scioly}' where id = '00000000-0000-4000-c000-000000000001';
update public.activities set tags = '{hacked}' where id = '00000000-0000-4000-c000-000000000002';
update public.activities set tags = '{hacked}' where id = '00000000-0000-4000-c000-000000000101';
reset role;
select is((select tags from public.activities where id = '00000000-0000-4000-c000-000000000001'), '{scioly}'::text[],
  'assigned staff can edit their activity');
select is((select tags from public.activities where id = '00000000-0000-4000-c000-000000000002'), '{science,trivia,buzzer}'::text[],
  'staff cannot edit an unassigned activity');
select is((select tags from public.activities where id = '00000000-0000-4000-c000-000000000101'), '{robots,engineering}'::text[],
  'NNHS staff cannot edit a Riverbend activity');

select tests.act_as('10000000-0000-4000-8000-000000000001');
update public.activities set name = 'Hacked' where id = '00000000-0000-4000-c000-000000000001';
reset role;
select is((select name from public.activities where id = '00000000-0000-4000-c000-000000000001'), 'Science Olympiad',
  'student cannot edit activity data');

select tests.act_as('10000000-0000-4000-8000-000000000005');
update public.activities set tags = '{bowl}' where id = '00000000-0000-4000-c000-000000000002';
update public.activities set tags = '{hacked}' where id = '00000000-0000-4000-c000-000000000101';
select throws_ok(
  $$ insert into public.activity_staff (activity_id, user_id, school_id)
     values ('00000000-0000-4000-c000-000000000101', '10000000-0000-4000-8000-000000000006', '00000000-0000-4000-a000-000000000002') $$,
  '42501', null, 'NNHS admin cannot assign staff in Riverbend');
reset role;
select is((select tags from public.activities where id = '00000000-0000-4000-c000-000000000002'), '{bowl}'::text[],
  'admin can edit any activity in their school');
select is((select tags from public.activities where id = '00000000-0000-4000-c000-000000000101'), '{robots,engineering}'::text[],
  'NNHS admin cannot administer Riverbend');

-- ---------------------------------------------------------------- integrity guards
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok(
  $$ insert into public.activity_staff (activity_id, user_id, school_id)
     values ('00000000-0000-4000-c000-000000000002', '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000001') $$,
  '23514', null, 'a student cannot be assigned as an activity maintainer');
select throws_ok(
  $$ update public.school_memberships set role = 'STAFF' where user_id = '10000000-0000-4000-8000-000000000005' $$,
  '42501', null, 'admin cannot demote themselves');
select throws_ok(
  $$ update public.activities set slug = 'x', school_id = '00000000-0000-4000-a000-000000000002'
     where id = '00000000-0000-4000-c000-000000000002' $$,
  '42501', null, 'school_id cannot be changed (no column privilege)');
reset role;
select throws_ok(
  $$ update public.activities set school_id = '00000000-0000-4000-a000-000000000002'
     where id = '00000000-0000-4000-c000-000000000002' $$,
  '42501', null, 'school_id is immutable even for the database owner');
select throws_ok(
  $$ insert into public.activities (school_id, slug, name, activity_type_id)
     select '00000000-0000-4000-a000-000000000001', 'cross', 'Cross school', id
     from public.activity_types where school_id = '00000000-0000-4000-a000-000000000002' limit 1 $$,
  '23503', null, 'an activity cannot use another school''s activity type');
select throws_ok(
  $$ insert into public.activity_staff (activity_id, user_id, school_id)
     values ('00000000-0000-4000-c000-000000000001', '10000000-0000-4000-8000-000000000007', '00000000-0000-4000-a000-000000000001') $$,
  '23514', null, 'staff from another school cannot be assigned');

select * from finish();
rollback;
