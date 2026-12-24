-- Milestone 2: profile visibility, editing rights, lifecycle/status guard, publish requirements,
-- create-draft and category RPCs.
begin;
select plan(37);
select tests.setup();

-- Sponsor (…003) maintains Science Olympiad (published) and Drama Club (draft) in these tests.
insert into public.activity_staff (activity_id, user_id, school_id) values
  ('00000000-0000-4000-c000-000000000004', '10000000-0000-4000-8000-000000000003', '00000000-0000-4000-a000-000000000001');

-- ---------------------------------------------------------------- visibility
select tests.act_as('10000000-0000-4000-8000-000000000001');
select results_eq(
  $$ select a.slug from public.activities a where a.id in ('00000000-0000-4000-c000-000000000001','00000000-0000-4000-c000-000000000002','00000000-0000-4000-c000-000000000003','00000000-0000-4000-c000-000000000004','00000000-0000-4000-c000-000000000005') order by a.slug $$,
  $$ values ('science-bowl'::text), ('science-olympiad'::text) $$,
  'students see only published activities of their school');
select results_eq(
  $$ select count(*)::int from public.activity_profiles where activity_id in ('00000000-0000-4000-c000-000000000001','00000000-0000-4000-c000-000000000002','00000000-0000-4000-c000-000000000003','00000000-0000-4000-c000-000000000004','00000000-0000-4000-c000-000000000005') $$, $$ values (2) $$,
  'students see only published profiles');
select is_empty(
  $$ select 1 from public.activity_categories where activity_id = '00000000-0000-4000-c000-000000000004' $$,
  'students cannot see categories of unpublished activities');

update public.activity_profiles set summary = 'Hacked' where id = '00000000-0000-4000-d000-000000000001';
reset role;
select isnt((select summary from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001'), 'Hacked',
  'students cannot edit profiles');

select tests.act_as('10000000-0000-4000-8000-000000000003');
select results_eq(
  $$ select count(*)::int from public.activity_profiles where status <> 'PUBLISHED' $$, $$ values (1) $$,
  'staff see unpublished profiles only for activities they maintain');

select tests.act_as('10000000-0000-4000-8000-000000000005');
select results_eq(
  $$ select count(*)::int from public.activity_profiles where activity_id in ('00000000-0000-4000-c000-000000000001','00000000-0000-4000-c000-000000000002','00000000-0000-4000-c000-000000000003','00000000-0000-4000-c000-000000000004','00000000-0000-4000-c000-000000000005') $$, $$ values (5) $$,
  'admin sees every profile in their school');
select is_empty(
  $$ select 1 from public.activity_profiles where school_id = '00000000-0000-4000-a000-000000000002' $$,
  'admin cannot see another school''s profiles');

select tests.act_as_anon();
select throws_ok($$ select * from public.activity_profiles $$, '42501', null, 'anon cannot read profiles');

-- ---------------------------------------------------------------- staff editing
select tests.act_as('10000000-0000-4000-8000-000000000003');
update public.activity_profiles set typical_session = 'Updated by sponsor' where id = '00000000-0000-4000-d000-000000000001';
update public.activity_profiles set typical_session = 'Hacked' where id = '00000000-0000-4000-d000-000000000002';
reset role;
select is((select typical_session from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001'),
  'Updated by sponsor', 'assigned staff can update a published profile later');
select is((select status::text from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001'),
  'PUBLISHED', 'editing a published profile keeps it published');
select is((select updated_by from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001'),
  '10000000-0000-4000-8000-000000000003'::uuid, 'updated_by records the editor');
select isnt((select typical_session from public.activity_profiles where id = '00000000-0000-4000-d000-000000000002'),
  'Hacked', 'staff cannot update an unassigned activity profile');

select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok(
  $$ update public.activity_profiles set summary = null where id = '00000000-0000-4000-d000-000000000001' $$,
  '23514', null, 'a published profile cannot lose a required field');
select throws_ok(
  $$ update public.activity_profiles set team_format = null where id = '00000000-0000-4000-d000-000000000001' $$,
  '23514', null, 'individual-or-team is required while published');
select throws_ok(
  $$ update public.activity_profiles set review_note = 'Looks good' where id = '00000000-0000-4000-d000-000000000004' $$,
  '42501', null, 'staff cannot write review notes');
select throws_ok(
  $$ update public.activity_profiles set status = 'PUBLISHED' where id = '00000000-0000-4000-d000-000000000004' $$,
  '42501', null, 'staff cannot publish when the school requires review');
select throws_ok(
  $$ update public.activity_profiles set status = 'APPROVED' where id = '00000000-0000-4000-d000-000000000004' $$,
  '42501', null, 'staff cannot approve');
select throws_ok(
  $$ update public.activity_profiles set status = 'SUBMITTED' where id = '00000000-0000-4000-d000-000000000004' $$,
  '23514', null, 'a profile without a summary cannot be submitted');

update public.activity_profiles set summary = 'Acting, set building and two shows a year.',
  schedule_notes = 'Practice daily after school in spring.'
where id = '00000000-0000-4000-d000-000000000004';
update public.activity_profiles set status = 'SUBMITTED' where id = '00000000-0000-4000-d000-000000000004';
reset role;
select is((select status::text from public.activity_profiles where id = '00000000-0000-4000-d000-000000000004'),
  'SUBMITTED', 'a profile with the essentials can be submitted for review');
select isnt((select submitted_at from public.activity_profiles where id = '00000000-0000-4000-d000-000000000004'),
  null, 'submitted_at is recorded');

select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok(
  $$ update public.activities set is_retired = true where id = '00000000-0000-4000-c000-000000000004' $$,
  '42501', null, 'staff cannot retire an activity');
select throws_ok(
  $$ update public.activity_profiles set status = 'DRAFT' where id = '00000000-0000-4000-d000-000000000001' $$,
  '42501', null, 'staff cannot unpublish');

-- ---------------------------------------------------------------- admin review
select tests.act_as('10000000-0000-4000-8000-000000000005');
update public.activity_profiles set status = 'NEEDS_REVISION', review_note = 'Add the meet schedule.'
  where id = '00000000-0000-4000-d000-000000000004';
reset role;
select is((select reviewed_by from public.activity_profiles where id = '00000000-0000-4000-d000-000000000004'),
  '10000000-0000-4000-8000-000000000005'::uuid, 'admin can return a profile for revision');

select tests.act_as('10000000-0000-4000-8000-000000000005');
update public.activity_profiles set status = 'PUBLISHED' where id = '00000000-0000-4000-d000-000000000003';
reset role;
select isnt((select published_at from public.activity_profiles where id = '00000000-0000-4000-d000-000000000003'),
  null, 'admin publish records published_at');
select tests.act_as('10000000-0000-4000-8000-000000000001');
select ok(exists(select 1 from public.activities where slug = 'key-club'), 'students see an activity once published');

-- Schools without required review let staff publish directly.
reset role;
update public.schools set require_review = false where slug = 'nnhs';
select tests.act_as('10000000-0000-4000-8000-000000000003');
update public.activity_profiles set status = 'PUBLISHED' where id = '00000000-0000-4000-d000-000000000004';
reset role;
select is((select status::text from public.activity_profiles where id = '00000000-0000-4000-d000-000000000004'),
  'PUBLISHED', 'staff can publish directly when review is not required');
update public.schools set require_review = true where slug = 'nnhs';

-- ---------------------------------------------------------------- create_activity_draft
-- The admin already has a club with this name. Nobody would use it for a real one, so the result
-- does not depend on what is already in the local database.
select tests.act_as('10000000-0000-4000-8000-000000000005');
select public.create_activity_draft('00000000-0000-4000-a000-000000000001', 'Pgtap Twin Club',
  (select id from public.activity_types where school_id = '00000000-0000-4000-a000-000000000001' and code = 'CLUB'),
  (select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code = 'STEM'));
select tests.act_as('10000000-0000-4000-8000-000000000004');
select lives_ok(
  $$ select public.create_activity_draft('00000000-0000-4000-a000-000000000001', 'Pgtap Twin Club',
       (select id from public.activity_types where school_id = '00000000-0000-4000-a000-000000000001' and code = 'CLUB'),
       (select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code = 'STEM')) $$,
  'staff can create a draft activity');
select results_eq(
  $$ select a.slug, p.status::text, s.user_id
     from public.activities a
     join public.activity_profiles p on p.activity_id = a.id
     join public.activity_staff s on s.activity_id = a.id
     where a.created_by = '10000000-0000-4000-8000-000000000004' $$,
  $$ values ('pgtap-twin-club-2'::text, 'DRAFT'::text, '10000000-0000-4000-8000-000000000004'::uuid) $$,
  'new draft has a unique slug, a DRAFT profile, and the creator as maintainer');

select tests.act_as('10000000-0000-4000-8000-000000000001');
select throws_ok(
  $$ select public.create_activity_draft('00000000-0000-4000-a000-000000000001', 'Student club',
       (select id from public.activity_types where school_id = '00000000-0000-4000-a000-000000000001' and code = 'CLUB'),
       (select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code = 'STEM')) $$,
  '42501', null, 'students cannot create activities');

select tests.act_as('10000000-0000-4000-8000-000000000007');
select throws_ok(
  $$ select public.create_activity_draft('00000000-0000-4000-a000-000000000001', 'Intruder club',
       '00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000') $$,
  '42501', null, 'staff from another school cannot create activities here');

reset role;
update public.schools set staff_can_create_activities = false where slug = 'nnhs';
select tests.act_as('10000000-0000-4000-8000-000000000004');
select throws_ok(
  $$ select public.create_activity_draft('00000000-0000-4000-a000-000000000001', 'Another club',
       (select id from public.activity_types where school_id = '00000000-0000-4000-a000-000000000001' and code = 'CLUB'),
       (select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code = 'STEM')) $$,
  '42501', null, 'staff cannot create activities when the school turns that off');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select lives_ok(
  $$ select public.create_activity_draft('00000000-0000-4000-a000-000000000001', 'Admin club',
       (select id from public.activity_types where school_id = '00000000-0000-4000-a000-000000000001' and code = 'CLUB'),
       (select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code = 'STEM')) $$,
  'admins can always create activities');
reset role;
update public.schools set staff_can_create_activities = true where slug = 'nnhs';

-- ---------------------------------------------------------------- categories RPC
select tests.act_as('10000000-0000-4000-8000-000000000003');
select lives_ok(
  $$ select public.set_activity_categories('00000000-0000-4000-c000-000000000001',
       (select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code = 'STEM'),
       array(select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code in ('MEDICAL', 'HUMANITIES'))) $$,
  'maintainer can replace categories');
select results_eq(
  $$ select count(*)::int from public.activity_categories where activity_id = '00000000-0000-4000-c000-000000000001' $$,
  $$ values (3) $$, 'categories were replaced');
select throws_ok(
  $$ select public.set_activity_categories('00000000-0000-4000-c000-000000000002',
       (select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code = 'STEM')) $$,
  '42501', null, 'unassigned staff cannot change categories');
reset role;
create temp table other_school_category as
  select id from public.categories where school_id = '00000000-0000-4000-a000-000000000002' and code = 'STEM';
grant select on other_school_category to authenticated;
select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok(
  $$ select public.set_activity_categories('00000000-0000-4000-c000-000000000001',
       (select id from other_school_category)) $$,
  '23503', null, 'categories from another school are rejected');
select throws_ok(
  $$ insert into public.activity_categories (activity_id, category_id, school_id)
     values ('00000000-0000-4000-c000-000000000002',
             (select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code = 'MEDICAL'),
             '00000000-0000-4000-a000-000000000001') $$,
  '42501', null, 'unassigned staff cannot add categories directly');

select * from finish();
rollback;
