-- The calendar: events and settings are private to their owner, everyone at the school can have them,
-- and only administrators change the school's hours and days off.
begin;
select plan(57);
select tests.setup();

-- A developer's own hours and days off don't matter here.
delete from public.school_hours;
delete from public.school_days_off;

-- Two checks per person: neither the events nor the settings. Then tries to change them all.
create function pg_temp.sees_nothing(p_user uuid, p_who text) returns setof text language plpgsql as $$
begin
  perform tests.act_as(p_user);
  return next is_empty('select 1 from public.personal_events', p_who || ' can''t see the events');
  return next is_empty('select 1 from public.calendar_settings', p_who || ' can''t see what is hidden');
  update public.personal_events set title = 'Changed';
  delete from public.personal_events;
  update public.calendar_settings set show_school = true;
end;
$$;

create function pg_temp.refuses(p_values text, p_why text) returns text language sql as $$
  select throws_ok(
    'insert into public.personal_events (school_id, user_id, kind, title, start_time, end_time, start_date, end_date, weekdays)
     values (''00000000-0000-4000-a000-000000000001'', ''10000000-0000-4000-8000-000000000001'', ''OTHER'', ' || p_values || ')',
    '23514', null, p_why);
$$;

-- ------------------------------------------------------------------ a student's own events
select tests.act_as('10000000-0000-4000-8000-000000000001');
select lives_ok(
  $$ insert into public.personal_events (id, school_id, user_id, title, kind, start_time, end_time, start_date, weekdays, location)
     values ('e0000000-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000001',
             'Work', 'WORK', '17:00', '19:00', '2027-01-18', '{1,3,5}', 'Corner Café') $$,
  'a student can add an event that repeats');
select lives_ok(
  $$ insert into public.personal_events (id, school_id, user_id, title, kind, start_time, end_time, start_date)
     values ('e0000000-0000-4000-8000-000000000002', '00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000001',
             'Party', 'OTHER', '20:00', '00:00', '2027-01-23') $$,
  'an event can last until midnight');
select lives_ok(
  $$ insert into public.calendar_settings (school_id, user_id, show_school, hidden_activity_ids)
     values ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000001', false, '{00000000-0000-4000-c000-000000000001}') $$,
  'a student can hide things on their calendar');
select lives_ok($$ update public.personal_events set title = 'Work at the café', end_time = '19:30' where title = 'Work' $$, 'a student can change an event');
select results_eq($$ select title, end_time::text from public.personal_events where kind = 'WORK' $$, $$ values ('Work at the café'::text, '19:30:00'::text) $$,
  'and sees the change');
select throws_ok($$ update public.personal_events set user_id = '10000000-0000-4000-8000-000000000002' $$, '42501', null, 'an event can''t be given to someone else');
select throws_ok(
  $$ insert into public.personal_events (school_id, user_id, title, kind, start_time, end_time, start_date)
     values ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000002', 'Gotcha', 'OTHER', '17:00', '19:00', '2027-01-18') $$,
  '42501', null, 'a student can''t add an event to someone else''s calendar');
select throws_ok(
  $$ insert into public.personal_events (school_id, user_id, title, kind, start_time, end_time, start_date)
     values ('00000000-0000-4000-a000-000000000002', '10000000-0000-4000-8000-000000000001', 'Elsewhere', 'OTHER', '17:00', '19:00', '2027-01-18') $$,
  '42501', null, 'a student has no calendar at another school');

-- ------------------------------------------------------------------ nobody else, not even administrators
select pg_temp.sees_nothing('10000000-0000-4000-8000-000000000002', 'another student');
select pg_temp.sees_nothing('10000000-0000-4000-8000-000000000003', 'a teacher');
select pg_temp.sees_nothing('10000000-0000-4000-8000-000000000005', 'the school''s administrator');
select pg_temp.sees_nothing('10000000-0000-4000-8000-000000000006', 'another school''s administrator');
select tests.act_as_anon();
select throws_ok($$ select 1 from public.personal_events $$, '42501', null, 'nobody sees events without signing in');
select throws_ok($$ select 1 from public.calendar_settings $$, '42501', null, 'or settings');
select tests.act_as('10000000-0000-4000-8000-000000000001');
select results_eq($$ select title from public.personal_events order by start_date $$, $$ values ('Work at the café'::text), ('Party'::text) $$,
  'and nobody else could change or delete them');

-- ------------------------------------------------------------------ teachers and administrators have their own
select tests.act_as('10000000-0000-4000-8000-000000000004');
select lives_ok(
  $$ insert into public.personal_events (school_id, user_id, title, kind, start_time, end_time, start_date)
     values ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000004', 'Grading', 'WORK', '16:00', '17:00', '2027-01-18') $$,
  'a teacher can add an event');
select lives_ok(
  $$ insert into public.calendar_settings (school_id, user_id, show_school) values ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000004', false) $$,
  'and hide school');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select lives_ok(
  $$ insert into public.personal_events (school_id, user_id, title, kind, start_time, end_time, start_date)
     values ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000005', 'Budget', 'WORK', '09:00', '10:00', '2027-01-18') $$,
  'an administrator can add an event');
select results_eq($$ select title from public.personal_events $$, $$ values ('Budget'::text) $$, 'and still sees nobody else''s');
select tests.act_as('10000000-0000-4000-8000-000000000008');
select throws_ok(
  $$ insert into public.personal_events (school_id, user_id, title, kind, start_time, end_time, start_date)
     values ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000008', 'Hello', 'OTHER', '09:00', '10:00', '2027-01-18') $$,
  '42501', null, 'someone who isn''t at the school has no calendar there');

-- ------------------------------------------------------------------ events that make no sense
select tests.act_as('10000000-0000-4000-8000-000000000001');
select pg_temp.refuses($$ '  ', '17:00', '19:00', '2027-01-18', null, '{}' $$, 'an event needs a title');
select pg_temp.refuses($$ 'A', '17:00', '16:00', '2027-01-18', null, '{}' $$, 'the end comes after the start');
select pg_temp.refuses($$ 'A', '17:00', '17:00', '2027-01-18', null, '{}' $$, 'an event takes some time');
select pg_temp.refuses($$ 'A', '17:02', '19:00', '2027-01-18', null, '{}' $$, 'the start is on a 5-minute step');
select pg_temp.refuses($$ 'A', '17:00', '19:01', '2027-01-18', null, '{}' $$, 'the end is on a 5-minute step');
select pg_temp.refuses($$ 'A', '17:00', '24:00', '2027-01-18', null, '{}' $$, 'midnight has only one spelling');
select pg_temp.refuses($$ 'A', '17:00', '19:00', '0027-01-18', null, '{}' $$, 'the year is a real one');
select pg_temp.refuses($$ 'A', '17:00', '19:00', '2027-01-18', '2027-01-17', '{1}' $$, 'the last day isn''t before the first');
select pg_temp.refuses($$ 'A', '17:00', '19:00', '2027-01-18', null, '{8}' $$, 'a week has seven days');
select pg_temp.refuses($$ 'A', '17:00', '19:00', '2027-01-18', '2027-02-18', '{}' $$, 'an event on one day has no last day');

-- ------------------------------------------------------------------ only this day
select lives_ok($$ select public.skip_event_day('e0000000-0000-4000-8000-000000000001', '2027-01-20') $$, 'one day of a repeating event can be taken out');
select results_eq($$ select skipped_dates from public.personal_events where kind = 'WORK' $$, $$ values ('{2027-01-20}'::date[]) $$, 'only that day');
select throws_ok($$ select public.skip_event_day('e0000000-0000-4000-8000-000000000001', '2027-01-20') $$, 'P0001', null, 'not twice');
select throws_ok($$ select public.skip_event_day('e0000000-0000-4000-8000-000000000001', '2027-01-21') $$, 'P0001', null, 'not a day without the event');
select throws_ok($$ select public.skip_event_day('e0000000-0000-4000-8000-000000000001', '2027-01-15') $$, 'P0001', null, 'not before the event starts');
select lives_ok(
  $$ select public.change_event_day('e0000000-0000-4000-8000-000000000001', '2027-01-22', 'Work', 'WORK', '2027-01-23', '10:00', '12:00', '') $$,
  'one day can be moved');
select results_eq(
  $$ select title, start_date::text, weekdays, skipped_dates, location from public.personal_events where kind = 'WORK' order by start_date $$,
  $$ values ('Work at the café'::text, '2027-01-18'::text, '{1,3,5}'::smallint[], '{2027-01-20,2027-01-22}'::date[], 'Corner Café'::text),
            ('Work'::text, '2027-01-23'::text, '{}'::smallint[], '{}'::date[], null) $$,
  'the day becomes an event of its own');
select throws_ok(
  $$ select public.change_event_day('e0000000-0000-4000-8000-000000000001', '2027-01-25', 'Work', 'WORK', '2027-01-25', '12:00', '10:00', null) $$,
  '23514', null, 'a change that makes no sense is refused');
select results_eq($$ select cardinality(skipped_dates) from public.personal_events where id = 'e0000000-0000-4000-8000-000000000001' $$, $$ values (2) $$,
  'and leaves the day where it was');

insert into public.personal_events (id, school_id, user_id, title, kind, start_time, end_time, start_date, end_date, weekdays)
values ('e0000000-0000-4000-8000-000000000003', '00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000001',
        'Two lessons', 'OTHER', '17:00', '18:00', '2027-02-02', '2027-02-10', '{2}');
select public.skip_event_day('e0000000-0000-4000-8000-000000000003', '2027-02-02');
select public.skip_event_day('e0000000-0000-4000-8000-000000000003', '2027-02-09');
select is_empty($$ select 1 from public.personal_events where title = 'Two lessons' $$, 'an event without any days left is gone');

select tests.act_as('10000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.skip_event_day('e0000000-0000-4000-8000-000000000001', '2027-01-25') $$, 'P0001', null, 'another student can''t take a day out');
select throws_ok(
  $$ select public.change_event_day('e0000000-0000-4000-8000-000000000001', '2027-01-25', 'Mine', 'OTHER', '2027-01-25', '17:00', '18:00', null) $$,
  'P0001', null, 'or change one');

-- ------------------------------------------------------------------ the school's hours and days off
select tests.act_as('10000000-0000-4000-8000-000000000005');
select lives_ok(
  $$ insert into public.school_hours (school_id, weekday, start_time, end_time)
     select '00000000-0000-4000-a000-000000000001', d, '07:45', '15:10' from generate_series(1, 5) d $$,
  'an administrator sets the school''s hours');
select lives_ok(
  $$ insert into public.school_days_off (school_id, name, first_date, last_date) values ('00000000-0000-4000-a000-000000000001', 'Test break', '2027-03-22', '2027-03-26') $$,
  'and its days off');
select throws_ok(
  $$ insert into public.school_hours (school_id, weekday, start_time, end_time) values ('00000000-0000-4000-a000-000000000001', 6, '07:45', '15:10') $$,
  '23514', null, 'school is Monday to Friday');
select throws_ok(
  $$ insert into public.school_hours (school_id, weekday, start_time, end_time) values ('00000000-0000-4000-a000-000000000002', 1, '07:45', '15:10') $$,
  '42501', null, 'an administrator can''t set another school''s hours');

select tests.act_as('10000000-0000-4000-8000-000000000001');
select results_eq($$ select count(*)::int from public.school_hours $$, $$ values (5) $$, 'students see the hours');
select results_eq($$ select name from public.school_days_off $$, $$ values ('Test break'::text) $$, 'and the days off');
update public.school_hours set end_time = '08:00';
delete from public.school_days_off;
select results_eq($$ select distinct end_time::text from public.school_hours $$, $$ values ('15:10:00'::text) $$, 'but can''t shorten the school day');
select tests.act_as('10000000-0000-4000-8000-000000000004');
delete from public.school_hours;
select throws_ok(
  $$ insert into public.school_days_off (school_id, name, first_date, last_date) values ('00000000-0000-4000-a000-000000000001', 'Free Friday', '2027-03-05', '2027-03-05') $$,
  '42501', null, 'teachers can''t add a day off');
select results_eq($$ select (select count(*)::int from public.school_hours), (select count(*)::int from public.school_days_off) $$, $$ values (5, 1) $$,
  'and nobody but administrators could remove anything');
select tests.act_as('10000000-0000-4000-8000-000000000006');
select is_empty($$ select 1 from public.school_hours $$, 'another school''s administrator doesn''t see the hours');

-- ------------------------------------------------------------------ an end to the number of events
reset role;
insert into public.personal_events (school_id, user_id, title, kind, start_time, end_time, start_date)
select '00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000002', 'Event ' || n, 'OTHER', '17:00', '18:00', '2027-01-18'
from generate_series(1, 1000) n;
select tests.act_as('10000000-0000-4000-8000-000000000002');
select throws_ok(
  $$ insert into public.personal_events (school_id, user_id, title, kind, start_time, end_time, start_date)
     values ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000002', 'One more', 'OTHER', '17:00', '18:00', '2027-01-18') $$,
  'P0001', 'Your calendar is full. Delete some old events first.', 'a calendar holds 1000 events');

select * from finish();
rollback;
