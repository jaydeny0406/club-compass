-- Starting a new school year. The dates are counted from today, because a year can only start once the last
-- one is over: last year ended 60 days ago, and the new one starts in 24 days (300 and 364 days, whole weeks).
begin;
select plan(52);
select tests.setup();
select tests.act_as_server();
delete from public.activity_log;
delete from public.directory_imports;
delete from public.activity_interests;
delete from public.personal_events;

create temporary table d as select
  current_date - 340 as old_first, current_date - 60 as old_last, current_date + 24 as new_first, current_date + 300 as new_last;
grant select on d to authenticated;
create function pg_temp.name_of(p_first date, p_last date) returns text language sql as $$
  select case when to_char(p_first, 'YYYY') = to_char(p_last, 'YYYY') then to_char(p_first, 'YYYY') else to_char(p_first, 'YYYY') || '-' || to_char(p_last, 'YYYY') end
$$;
delete from public.academic_years where id = '00000000-0000-4000-b000-000000000002';

-- ------------------------------------------------------------------ the dates of the current year
select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.change_school_year('00000000-0000-4000-a000-000000000001', current_date, current_date + 200) $$, '42501', null, 'a teacher cannot change the school year');
select throws_ok($$ select public.start_school_year('00000000-0000-4000-a000-000000000001', new_first, new_last) from d $$, '42501', null, 'or start one');
select tests.act_as('10000000-0000-4000-8000-000000000006');
select throws_ok($$ select public.start_school_year('00000000-0000-4000-a000-000000000001', new_first, new_last) from d $$, '42501', null, 'nor can the administrator of another school');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok($$ insert into public.academic_years (school_id, label, start_date, end_date) values ('00000000-0000-4000-a000-000000000001', '2040-2041', '2040-08-01', '2041-05-30') $$,
  '42501', null, 'an administrator cannot add a year directly');
select throws_ok($$ update public.academic_years set is_current = false $$, '42501', null, 'or switch it directly');
select throws_ok($$ select public.change_school_year('00000000-0000-4000-a000-000000000001', '2027-05-28', '2026-08-12') $$, '23514', null, 'the last day comes after the first');
select throws_ok($$ select public.change_school_year('00000000-0000-4000-a000-000000000001', '2026-08-12', '2028-05-28') $$, '23514', null, 'a year does not have two years');
select throws_ok($$ select public.change_school_year('00000000-0000-4000-a000-000000000001', null, '2028-05-28') $$, '23514', null, 'both days are needed');
select is(public.change_school_year('00000000-0000-4000-a000-000000000001', '2031-08-12', '2032-05-28'), '2031-2032', 'an administrator can correct the dates');
select results_eq(
  $$ select label, start_date, end_date from public.academic_years where id = '00000000-0000-4000-b000-000000000001' $$,
  $$ values ('2031-2032', '2031-08-12'::date, '2032-05-28'::date) $$, 'and the name follows them');
select is(public.change_school_year('00000000-0000-4000-a000-000000000001', '2031-01-12', '2031-11-28'), '2031', 'a year in one calendar year has a short name');

select tests.act_as_server();
update public.activity_profiles set status = 'DRAFT' where id = '00000000-0000-4000-d000-000000000001';
delete from public.recurring_meetings where profile_id = '00000000-0000-4000-d000-000000000001';
insert into public.recurring_meetings (school_id, activity_id, profile_id, title, weekdays, start_time, start_date, end_date, sort_order)
select '00000000-0000-4000-a000-000000000001'::uuid, '00000000-0000-4000-c000-000000000001'::uuid, '00000000-0000-4000-d000-000000000001'::uuid, v.title, '{1}', '15:30', v.first_day, v.last_day, v.position
from (values ('Whole year', '2031-01-12'::date, '2031-11-28'::date, 0), ('Own dates', '2031-02-03', '2031-10-10', 1), ('No dates', null, null, 2), ('From late November', '2031-11-20', '2031-11-28', 3))
  as v (title, first_day, last_day, position);
alter table public.activity_profiles disable trigger touch;
update public.activity_profiles set updated_at = '2030-01-01' where id = '00000000-0000-4000-d000-000000000001';
alter table public.activity_profiles enable trigger touch;
delete from public.activity_log;
select tests.act_as('10000000-0000-4000-8000-000000000005');
select is(public.change_school_year('00000000-0000-4000-a000-000000000001', '2031-01-15', '2031-11-14'), '2031', 'the dates change once more');
select results_eq(
  $$ select title, start_date, end_date from public.recurring_meetings where profile_id = '00000000-0000-4000-d000-000000000001' order by sort_order $$,
  $$ values ('Whole year', '2031-01-15'::date, '2031-11-14'::date), ('Own dates', '2031-02-03', '2031-10-10'), ('No dates', null, null), ('From late November', '2031-11-20', '2031-11-28') $$,
  'meetings of the whole year follow, the others stay');
select is((select updated_at from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001'), '2030-01-01'::timestamptz, 'that does not make a page look newer');
select is_empty($$ select 1 from public.activity_log $$, 'and is not in the history of the club');

-- ------------------------------------------------------------------ last year: what the clubs look like
select tests.act_as_server();
update public.academic_years set (start_date, end_date, label) = (select old_first, old_last, pg_temp.name_of(old_first, old_last) from d)
where id = '00000000-0000-4000-b000-000000000001';
update public.activity_profiles set status = 'DRAFT' where id = '00000000-0000-4000-d000-000000000001';
delete from public.recurring_meetings where profile_id = '00000000-0000-4000-d000-000000000001';
insert into public.recurring_meetings (school_id, activity_id, profile_id, title, recurrence_type, weekdays, start_time, end_time, start_date, end_date, sort_order, location)
select '00000000-0000-4000-a000-000000000001'::uuid, '00000000-0000-4000-c000-000000000001'::uuid, '00000000-0000-4000-d000-000000000001'::uuid, v.*
from d cross join lateral (values
  ('Open', 'WEEKLY'::public.recurrence_type, array[1]::smallint[], '15:30'::time, '16:30'::time, null::date, null::date, 0, 'Room 1'),
  ('Whole year', 'WEEKLY', array[2]::smallint[], '15:30', null, d.old_first, d.old_last, 1, null),
  ('Season', 'WEEKLY', array[3]::smallint[], '15:30', '17:00', d.old_first + 70, d.old_first + 140, 2, null),
  ('Late start', 'WEEKLY', array[4]::smallint[], '15:30', '17:00', d.old_last - 1, null, 3, null),
  ('Every other week', 'BIWEEKLY', array[5]::smallint[], '15:30', '17:00', d.old_first + 9, null, 4, null)) as v (title, kind, days, starts, ends, first_day, last_day, position, place);
update public.activity_profiles set
  status = 'PUBLISHED', published_at = now() - interval '200 days', last_verified_at = now() - interval '200 days', imported_at = now() - interval '201 days',
  summary = 'We build things.', team_format = 'TEAM', natures = array(select unnest(enum_range(null::public.activity_nature)) limit 2), seasons = '{FALL,SPRING}',
  sponsors = '[{"name":"A Teacher","title":"Sponsor","email":"pgtap.sponsor@naperville203.org"}]', student_leaders = '[{"name":"A Student","title":"President"}]',
  join_any_time = 'NO', join_window_end = current_date - 200, join_window_note = 'Come to the first meeting.', review_note = null
where id = '00000000-0000-4000-d000-000000000001';
insert into public.activity_events (school_id, activity_id, profile_id, title, event_type, starts_at)
values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', 'Old competition',
  (enum_range(null::public.event_type))[1], date_trunc('hour', now()) - interval '100 days');
alter table public.activity_profiles disable trigger touch;
update public.activity_profiles set updated_at = now() - interval '150 days' where id = '00000000-0000-4000-d000-000000000001';
alter table public.activity_profiles enable trigger touch;
update public.activity_profiles set status = 'INACTIVE' where id = '00000000-0000-4000-d000-000000000002';
update public.activities set is_retired = true where id = '00000000-0000-4000-c000-000000000005';
insert into public.activity_interests (school_id, activity_id, academic_year_id, user_id, student_name, student_email, grade, is_new, student_number)
values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-b000-000000000001', '10000000-0000-4000-8000-000000000001',
  'Student One', 'pgtap.student1@stu.naperville203.org', 10, true, '123456');
insert into public.personal_events (school_id, user_id, title, kind, start_time, end_time, start_date, weekdays, end_date)
select '00000000-0000-4000-a000-000000000001'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, v.title, 'WORK'::public.personal_event_kind, '16:00'::time, '18:00'::time, v.first_day, v.days, v.last_day
from (values ('Over', current_date - 5, '{}'::smallint[], null::date), ('Today', current_date, '{}', null), ('Coming', current_date + 5, '{}', null),
  ('Weekly, over', current_date - 90, '{1}', current_date - 1), ('Weekly, until today', current_date - 90, '{1}', current_date), ('Weekly, for good', current_date - 300, '{1}', null))
  as v (title, first_day, days, last_day);
insert into public.personal_events (school_id, user_id, title, kind, start_time, end_time, start_date) values
  ('00000000-0000-4000-a000-000000000002', '10000000-0000-4000-8000-000000000007', 'Riverbend', 'WORK', '16:00', '18:00', current_date - 5),
  ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000003', 'Of a teacher', 'WORK', '16:00', '18:00', current_date - 5),
  ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000005', 'Of an administrator', 'WORK', '16:00', '18:00', current_date - 5);
delete from public.activity_log;

-- ------------------------------------------------------------------ when it can't start
update public.academic_years set end_date = current_date + 1 where id = '00000000-0000-4000-b000-000000000001';
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok($$ select public.start_school_year('00000000-0000-4000-a000-000000000001', new_first, new_last) from d $$, '23514', null, 'not before the old year is over');
select tests.act_as_server();
update public.academic_years set end_date = (select old_last from d) where id = '00000000-0000-4000-b000-000000000001';
insert into public.directory_imports (id, school_id, file_name, file_kind, status, reader)
values ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-a000-000000000001', 'list.pdf', 'PDF', 'CHECKING', 'PRACTICE');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok($$ select public.start_school_year('00000000-0000-4000-a000-000000000001', new_first, new_last) from d $$, '23514', 'An import of clubs isn’t finished yet. Finish it first.', 'not in the middle of an import');
select tests.act_as_server();
delete from public.directory_imports;
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok($$ select public.start_school_year('00000000-0000-4000-a000-000000000001', old_last, new_last) from d $$, '23514', null, 'not with dates in the old year');
select throws_ok($$ select public.start_school_year('00000000-0000-4000-a000-000000000001', old_last + 1, old_last + 30) from d $$, '23514', null, 'not with a year that is over');
select throws_ok($$ select public.start_school_year('00000000-0000-4000-a000-000000000001', new_last, new_first) from d $$, '23514', null, 'not the wrong way round');
select results_eq($$ select is_current from public.academic_years where school_id = '00000000-0000-4000-a000-000000000001' $$, $$ values (true) $$, 'and then nothing has changed');

-- ------------------------------------------------------------------ it starts
select is(
  (select public.start_school_year('00000000-0000-4000-a000-000000000001', new_first, new_last) from d),
  (select count(*)::int from public.activity_profiles p join public.activities a on a.id = p.activity_id
   where p.academic_year_id = '00000000-0000-4000-b000-000000000001' and not a.is_retired),
  'every club that is still there comes along');
select results_eq(
  $$ select y.label, y.start_date, y.end_date from public.academic_years y where y.school_id = '00000000-0000-4000-a000-000000000001' and y.is_current $$,
  $$ select pg_temp.name_of(new_first, new_last), new_first, new_last from d $$, 'one school year is the current one, with its dates and name');
select results_eq($$ select count(*)::int from public.academic_years where school_id = '00000000-0000-4000-a000-000000000001' $$, $$ values (2) $$, 'the old one is kept');
create temporary table n as select p.* from public.activity_profiles p join public.academic_years y on y.id = p.academic_year_id and y.is_current;
select results_eq(
  $$ select status::text, summary, team_format::text, natures, seasons, sponsors, join_any_time::text, join_window_note from n where activity_id = '00000000-0000-4000-c000-000000000001' $$,
  $$ select status::text, summary, team_format::text, natures, seasons, sponsors, join_any_time::text, join_window_note from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001' $$,
  'a page looks the same');
select results_eq(
  $$ select carried_over_at = now(), last_verified_at, imported_at, student_leaders, join_window_end, published_at = now(), updated_at = now() - interval '150 days'
     from n where activity_id = '00000000-0000-4000-c000-000000000001' $$,
  $$ values (true, null::timestamptz, null::timestamptz, '[]'::jsonb, null::date, true, true) $$,
  'but nobody has checked it yet, last year''s student leaders and deadline are gone, and the last change stays the last change');
select is((select status::text from n where activity_id = '00000000-0000-4000-c000-000000000002'), 'INACTIVE', 'a hidden club stays hidden');
select is((select status::text from n where activity_id = '00000000-0000-4000-c000-000000000003'), 'SUBMITTED', 'a club that waits for a review still waits');
select is_empty($$ select 1 from n where activity_id = '00000000-0000-4000-c000-000000000005' $$, 'a retired club stays behind');
select results_eq(
  $$ select m.title, m.start_date, m.end_date from public.recurring_meetings m join n on n.id = m.profile_id where n.activity_id = '00000000-0000-4000-c000-000000000001' order by m.sort_order $$,
  $$ select v.* from d cross join lateral (values ('Open', null::date, null::date), ('Whole year', d.new_first, d.new_last),
     ('Season', d.new_first + 70, d.new_first + 140), ('Late start', d.new_first + 279 - 3, null), ('Every other week', null, null)) as v $$,
  'the meetings come along, with their dates in the new year, and no guess about every other week');
select results_eq(
  $$ select m.title, m.weekdays, m.start_time, m.end_time, m.location, m.recurrence_type from public.recurring_meetings m join n on n.id = m.profile_id where n.activity_id = '00000000-0000-4000-c000-000000000001' order by m.sort_order $$,
  $$ select title, weekdays, start_time, end_time, location, recurrence_type from public.recurring_meetings where profile_id = '00000000-0000-4000-d000-000000000001' order by sort_order $$,
  'on the same days, at the same times');
select is_empty($$ select 1 from public.activity_events e join n on n.id = e.profile_id $$, 'events with a date do not come along');
select is_empty($$ select 1 from public.activity_profiles p join n on n.id = p.id where p.school_id = '00000000-0000-4000-a000-000000000002' and p.carried_over_at is not null $$, 'other schools are not touched');
select results_eq(
  $$ select action::text, detail, user_id from public.activity_log $$,
  $$ select 'SCHOOL_YEAR', pg_temp.name_of(new_first, new_last), '10000000-0000-4000-8000-000000000005'::uuid from d $$, 'the history has one entry, not one for every club');

select tests.act_as_server();
select is_empty($$ select 1 from public.activity_interests $$, 'names, grades and student IDs from "I''m interested" are deleted');
select results_eq(
  $$ select title from public.personal_events order by title $$,
  $$ values ('Coming'), ('Of a teacher'), ('Of an administrator'), ('Riverbend'), ('Today'), ('Weekly, for good'), ('Weekly, until today') $$,
  'events of students that are over are deleted, at this school only');

-- ------------------------------------------------------------------ afterwards
select tests.act_as('10000000-0000-4000-8000-000000000001');
select results_eq(
  $$ select carried_over_at is not null, last_verified_at from public.activity_profiles where activity_id = '00000000-0000-4000-c000-000000000001' $$,
  $$ values (true, null::timestamptz) $$, 'students see the new page, and that nobody has checked it');
select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok($$ update public.activity_profiles set carried_over_at = null $$, '42501', null, 'nobody can take the mark off');
update public.activity_profiles set last_verified_at = '2000-01-01' where activity_id = '00000000-0000-4000-c000-000000000001' and carried_over_at is not null;
select is((select last_verified_at from public.activity_profiles where activity_id = '00000000-0000-4000-c000-000000000001' and carried_over_at is not null), now(),
  'a teacher can say that everything is up to date');
select lives_ok(
  $$ insert into public.recurring_meetings (school_id, activity_id, profile_id, weekdays, start_time)
     select school_id, activity_id, id, '{2}', '15:30' from public.activity_profiles where activity_id = '00000000-0000-4000-c000-000000000001' and carried_over_at is not null $$,
  'and change the meetings of this year');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok(
  $$ insert into public.activity_profiles (school_id, activity_id, academic_year_id, status, carried_over_at)
     values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000005', '00000000-0000-4000-b000-000000000001', 'PUBLISHED', now()) $$,
  '42501', null, 'the mark is not a way around the review');
select throws_ok($$ select public.start_school_year('00000000-0000-4000-a000-000000000001', new_last + 80, new_last + 300) from d $$, '23514', null, 'pressing twice does not start two years');
select throws_ok($$ select public.change_school_year('00000000-0000-4000-a000-000000000001', old_last - 3, new_last - 30) from d $$, '23514', null, 'the new year cannot begin in the old one');
select lives_ok($$ select public.change_school_year('00000000-0000-4000-a000-000000000001', new_first + 7, new_last) from d $$, 'its dates can still be corrected');
select lives_ok(
  $$ select public.create_activity_draft('00000000-0000-4000-a000-000000000001', 'Brand New Club',
     (select id from public.activity_types where school_id = '00000000-0000-4000-a000-000000000001' and is_active limit 1),
     (select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and is_active limit 1)) $$, 'new clubs go into the new year');
select is((select y.is_current from public.activity_profiles p join public.activities a on a.id = p.activity_id and a.name = 'Brand New Club' join public.academic_years y on y.id = p.academic_year_id), true, 'this one, too');

-- ------------------------------------------------------------------ a year that was prepared, and the first year of a school
select tests.act_as_server();
update public.academic_years set (start_date, end_date, label) = (select old_first, old_last, 'Before' from d) where school_id = '00000000-0000-4000-a000-000000000002';
insert into public.academic_years (id, school_id, label, start_date, end_date)
select '00000000-0000-4000-b000-000000000009', '00000000-0000-4000-a000-000000000002', pg_temp.name_of(new_first, new_last), new_first + 3, new_last + 3 from d;
insert into public.schools (id, slug, name, timezone, staff_email_domains) values ('00000000-0000-4000-a000-000000000003', 'pgtap-new', 'New School', 'America/Chicago', '{new-school.test}');
insert into public.school_memberships (school_id, user_id, role) values ('00000000-0000-4000-a000-000000000003', '10000000-0000-4000-8000-000000000006', 'ADMIN');
select tests.act_as('10000000-0000-4000-8000-000000000006');
select is((select public.start_school_year('00000000-0000-4000-a000-000000000002', new_first, new_last) from d), 1, 'a year that was prepared before is used');
select results_eq(
  $$ select id, start_date, end_date from public.academic_years where school_id = '00000000-0000-4000-a000-000000000002' and is_current $$,
  $$ select '00000000-0000-4000-b000-000000000009'::uuid, new_first, new_last from d $$, 'with the dates that were just entered');
select throws_ok($$ select public.change_school_year('00000000-0000-4000-a000-000000000003', new_first, new_last) from d $$, '23514', null, 'a new school has no year to change');
select is((select public.start_school_year('00000000-0000-4000-a000-000000000003', new_first, new_last) from d), 0, 'but it can start its first one');
select is((select count(*)::int from public.academic_years where school_id = '00000000-0000-4000-a000-000000000003' and is_current), 1, 'and then has one');
select throws_ok($$ select public.change_school_year('00000000-0000-4000-a000-000000000002', new_first, new_first + 401) from d $$, '23514', null, 'a typo in the year is noticed');

select * from finish();
rollback;
