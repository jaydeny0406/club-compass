-- Milestone 3: recurring meetings, dated events, schedule publish requirement, isolation.
begin;
select plan(25);
select tests.setup();

insert into public.activity_staff (activity_id, user_id, school_id) values
  ('00000000-0000-4000-c000-000000000004', '10000000-0000-4000-8000-000000000003', '00000000-0000-4000-a000-000000000001');

-- ---------------------------------------------------------------- visibility
select tests.act_as('10000000-0000-4000-8000-000000000001');
select ok((select count(*) from public.recurring_meetings where activity_id = '00000000-0000-4000-c000-000000000001') = 2,
  'students see meetings of a published activity');
select ok((select count(*) from public.activity_events where activity_id = '00000000-0000-4000-c000-000000000001') = 3,
  'students see events of a published activity');
select is_empty($$ select 1 from public.recurring_meetings where activity_id = '00000000-0000-4000-c000-000000000003' $$,
  'students cannot see meetings of an unpublished activity');
select is_empty($$ select 1 from public.recurring_meetings where school_id = '00000000-0000-4000-a000-000000000002' $$,
  'students cannot see another school''s meetings');
select throws_ok(
  $$ insert into public.recurring_meetings (school_id, activity_id, profile_id, weekdays, start_time, end_time)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', '{1}', '15:00', '16:00') $$,
  '42501', null, 'students cannot add meetings');

-- ---------------------------------------------------------------- staff editing
select tests.act_as('10000000-0000-4000-8000-000000000003');
select lives_ok(
  $$ insert into public.recurring_meetings (school_id, activity_id, profile_id, title, weekdays, start_time, end_time, season)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001',
             'Spring practice', '{1,3}', '15:30', '17:00', 'SPRING') $$,
  'assigned staff can add a second (seasonal) schedule row');
select is((select created_by from public.recurring_meetings where title = 'Spring practice'),
  '10000000-0000-4000-8000-000000000003'::uuid, 'created_by is recorded');
select is((select status::text from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001'),
  'PUBLISHED', 'editing the schedule keeps a published profile published');
select throws_ok(
  $$ insert into public.recurring_meetings (school_id, activity_id, profile_id, weekdays, start_time, end_time)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000002', '00000000-0000-4000-d000-000000000002', '{1}', '15:00', '16:00') $$,
  '42501', null, 'staff cannot add meetings to an unassigned activity');
select throws_ok(
  $$ insert into public.recurring_meetings (school_id, activity_id, profile_id, weekdays, start_time, end_time)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000002', '{1}', '15:00', '16:00') $$,
  '23503', null, 'a meeting cannot point at another activity''s profile');
select throws_ok(
  $$ insert into public.recurring_meetings (school_id, activity_id, profile_id, recurrence_type, weekdays, start_time, end_time)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', 'WEEKLY', '{}', '15:00', '16:00') $$,
  '23514', null, 'a weekly meeting needs at least one day');
select throws_ok(
  $$ insert into public.recurring_meetings (school_id, activity_id, profile_id, weekdays, start_time, end_time)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', '{1}', '16:00', '15:00') $$,
  '23514', null, 'end time must be after start time');
select throws_ok(
  $$ insert into public.recurring_meetings (school_id, activity_id, profile_id, recurrence_type)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', 'VARIES') $$,
  '23514', null, 'a varying schedule needs an explanation');

select lives_ok(
  $$ insert into public.activity_events (school_id, activity_id, profile_id, title, event_type, starts_at, ends_at)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001',
             'Invitational', 'COMPETITION', '2027-01-16 14:00+00', '2027-01-16 22:00+00') $$,
  'assigned staff can add an event');
select lives_ok(
  $$ update public.activity_events set event_status = 'CANCELLED' where title = 'Invitational' $$,
  'assigned staff can edit an event');
select throws_ok(
  $$ insert into public.activity_events (school_id, activity_id, profile_id, title, event_type, starts_at, ends_at)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001',
             'Backwards', 'GAME', '2027-01-16 14:00+00', '2027-01-16 13:00+00') $$,
  '23514', null, 'an event cannot end before it starts');

-- ---------------------------------------------------------------- 5-minute steps
select throws_ok(
  $$ insert into public.recurring_meetings (school_id, activity_id, profile_id, weekdays, start_time, end_time)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', '{2}', '15:32', '17:00') $$,
  '23514', null, 'meeting times are in 5-minute steps');
select throws_ok(
  $$ insert into public.activity_events (school_id, activity_id, profile_id, title, event_type, starts_at)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', 'Off step', 'GAME', '2027-01-16 14:03+00') $$,
  '23514', null, 'event times are in 5-minute steps');
select lives_ok(
  $$ insert into public.activity_events (school_id, activity_id, profile_id, title, event_type, starts_at, ends_at)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', 'On step', 'GAME', '2027-01-16 14:05+00', '2027-01-16 15:55+00') $$,
  'any 5-minute time is allowed');

-- ---------------------------------------------------------------- publish requirement: schedule
update public.activity_profiles set summary = 'Acting, set building and two shows a year.'
where id = '00000000-0000-4000-d000-000000000004';
select throws_like(
  $$ update public.activity_profiles set status = 'SUBMITTED' where id = '00000000-0000-4000-d000-000000000004' $$,
  '%meeting_schedule%', 'a profile without a schedule cannot be submitted');
insert into public.recurring_meetings (school_id, activity_id, profile_id, weekdays, start_time, end_time)
  values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000004', '00000000-0000-4000-d000-000000000004', '{1,2,3,4,5}', '15:30', '17:30');
select lives_ok(
  $$ update public.activity_profiles set status = 'SUBMITTED' where id = '00000000-0000-4000-d000-000000000004' $$,
  'adding a meeting time satisfies the schedule requirement');

-- ---------------------------------------------------------------- admins and isolation
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_like(
  $$ delete from public.recurring_meetings where activity_id = '00000000-0000-4000-c000-000000000002' $$,
  '%meeting_schedule%', 'the last meeting of a published activity cannot be removed without schedule notes');
update public.activity_profiles set schedule_notes = 'Practices are announced weekly.' where id = '00000000-0000-4000-d000-000000000002';
select lives_ok(
  $$ delete from public.recurring_meetings where activity_id = '00000000-0000-4000-c000-000000000002' $$,
  'with schedule notes, the last meeting can be removed');
select throws_ok(
  $$ insert into public.activity_events (school_id, activity_id, profile_id, title, event_type, starts_at)
     values ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-c000-000000000101', '00000000-0000-4000-d000-000000000101',
             'Intrusion', 'OTHER', now()) $$,
  '42501', null, 'NNHS admin cannot add events to another school');
select is_empty(
  $$ select 1 from public.activity_events where school_id = '00000000-0000-4000-a000-000000000002' $$,
  'NNHS admin cannot read another school''s events');

select * from finish();
rollback;
