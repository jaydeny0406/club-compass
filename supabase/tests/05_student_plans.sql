-- Milestone 5: saved activities are private to their owner.
begin;
select plan(12);
select tests.setup();

-- Student One saves Science Olympiad (published) through the RPC.
select tests.act_as('10000000-0000-4000-8000-000000000001');
select is(public.set_activity_saved('00000000-0000-4000-c000-000000000001', true), true, 'a student can save a published activity');
select lives_ok($$ select public.set_activity_saved('00000000-0000-4000-c000-000000000001', true) $$, 'saving twice is harmless');
select results_eq($$ select count(*)::int from public.student_plan_activities $$, $$ values (1) $$, 'the saved activity is in their plan');
select results_eq($$ select name, is_default from public.student_plans $$, $$ values ('Saved Activities'::text, true) $$,
  'a default "Saved Activities" list is created on first save');
select throws_ok($$ select public.set_activity_saved('00000000-0000-4000-c000-000000000004', true) $$, '42501', null,
  'an unpublished activity cannot be saved');
select throws_ok($$ select public.set_activity_saved('00000000-0000-4000-c000-000000000101', true) $$, '42501', null,
  'another school''s activity cannot be saved');

-- Other people cannot see it.
select tests.act_as('10000000-0000-4000-8000-000000000002');
select is_empty($$ select 1 from public.student_plan_activities $$, 'another student cannot see someone else''s saved activities');
select is_empty($$ select 1 from public.student_plans $$, 'another student cannot see someone else''s plan');
select throws_ok(
  $$ insert into public.student_plan_activities (plan_id, activity_id, school_id, user_id)
     values ((select id from public.student_plans limit 1), '00000000-0000-4000-c000-000000000002',
             '00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'another student cannot add to someone else''s plan');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select is_empty($$ select 1 from public.student_plan_activities $$, 'school admins cannot see students'' saved activities');
select tests.act_as('10000000-0000-4000-8000-000000000003');
select is_empty($$ select 1 from public.student_plans $$, 'staff cannot see students'' plans');

-- Unsaving.
select tests.act_as('10000000-0000-4000-8000-000000000001');
select public.set_activity_saved('00000000-0000-4000-c000-000000000001', false);
select is_empty($$ select 1 from public.student_plan_activities $$, 'a student can unsave an activity');

select * from finish();
rollback;
