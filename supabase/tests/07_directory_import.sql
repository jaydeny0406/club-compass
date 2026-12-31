-- Club directory import: optional sections, monthly meetings, editing access by email, and the
-- import itself (decision 012). Everything here happens inside one transaction and is rolled back.
begin;
select plan(74);
select tests.setup();

create temporary table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated;

-- Fixture users: 1 student, 3 sponsor of Science Olympiad, 4 unassigned teacher, 5 NNHS admin,
-- 6 Riverbend admin, 8 outsider.

-- ================================================================ optional answers and people
select tests.act_as('10000000-0000-4000-8000-000000000003');
select lives_ok(
  $$ update public.activity_profiles
     set typical_session = 'Build nights and mock meets', service_hours = 'YES', approx_participants = 30
     where id = '00000000-0000-4000-d000-000000000001' $$,
  'a sponsor can fill in the optional answers of their own activity');
select lives_ok(
  $$ update public.activity_profiles
     set sponsors = '[{"name": "Ms. Test", "title": "Sponsor", "email": "ms.test@naperville203.org"}, {"name": "Mr. Test", "title": null, "email": null}]'
     where id = '00000000-0000-4000-d000-000000000001' $$,
  'a teacher can have an email next to their name');
select throws_ok(
  $$ update public.activity_profiles set sponsors = '[{"name": "Ms. Test", "email": "not an email"}]'
     where id = '00000000-0000-4000-d000-000000000001' $$,
  '23514', null, 'a teacher''s email must look like an email');
select lives_ok(
  $$ update public.activity_profiles set student_leaders = '[{"name": "Sam", "email": "sam@stu.naperville203.org"}]'
     where id = '00000000-0000-4000-d000-000000000001' $$,
  'staff can add a student leader''s school email');
select throws_ok(
  $$ update public.activity_profiles set student_leaders = '[{"name": "Sam", "email": "not an email"}]'
     where id = '00000000-0000-4000-d000-000000000001' $$,
  '23514', null, 'a student leader''s email must look like an email');
select tests.act_as('10000000-0000-4000-8000-000000000001');
select is_empty(
  $$ update public.activity_profiles set typical_session = 'Nope' where id = '00000000-0000-4000-d000-000000000001' returning id $$,
  'being listed as a leader gives a student no editing access');
select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok(
  $$ update public.activity_profiles set imported_at = now() where id = '00000000-0000-4000-d000-000000000001' $$,
  '42501', null, 'staff cannot mark a page as imported');

-- ================================================================ meetings
create function pg_temp.add_meeting(p_type text, p_days smallint[], p_weeks smallint[], p_start time, p_end time, p_notes text) returns text
language sql as $$
  select format('insert into public.recurring_meetings (school_id, activity_id, profile_id, recurrence_type, weekdays, month_weeks, start_time, end_time, notes)
    values (%L, %L, %L, %L, %L, %L, %L, %L, %L)',
    '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001',
    p_type, p_days, p_weeks, p_start, p_end, p_notes);
$$;
select lives_ok(pg_temp.add_meeting('WEEKLY', '{2}', '{}', '15:15', null, null), 'a weekly meeting may have only a start time');
select throws_ok(pg_temp.add_meeting('WEEKLY', '{2}', '{}', null, null, 'after school'), '23514', null, 'a weekly meeting still needs a start time');
select throws_ok(pg_temp.add_meeting('WEEKLY', '{2}', '{1}', '15:15', null, null), '23514', null, 'weeks of the month are only for monthly meetings');
select lives_ok(pg_temp.add_meeting('MONTHLY', '{1}', '{1,3}', '15:15', '16:00', null), 'first and third Monday of the month');
select lives_ok(pg_temp.add_meeting('MONTHLY', '{4}', '{-1}', '07:15', null, null), 'last Thursday of the month');
select lives_ok(pg_temp.add_meeting('MONTHLY', '{}', '{}', null, null, 'See the announcements for each date'), 'a monthly meeting can be explained instead');
select throws_ok(pg_temp.add_meeting('MONTHLY', '{}', '{}', null, null, null), '23514', null, 'a monthly meeting needs a day and time, or an explanation');
select throws_ok(pg_temp.add_meeting('MONTHLY', '{1}', '{5}', '15:15', null, null), '23514', null, 'there is no fifth week choice');
select throws_ok(pg_temp.add_meeting('VARIES', '{}', '{}', null, '16:00', 'It varies'), '23514', null, 'an end time needs a start time');

-- ================================================================ editing access by email
select throws_ok(
  $$ select public.assign_activity_editor('00000000-0000-4000-c000-000000000001', 'pgtap.teacher@naperville203.org') $$,
  '42501', null, 'a sponsor cannot give other people access');
select tests.act_as('10000000-0000-4000-8000-000000000006');
select throws_ok(
  $$ select public.assign_activity_editor('00000000-0000-4000-c000-000000000004', 'pgtap.teacher@naperville203.org') $$,
  '42501', null, 'another school''s admin cannot give access here');

select tests.act_as('10000000-0000-4000-8000-000000000005');
select is(public.assign_activity_editor('00000000-0000-4000-c000-000000000004', '  PGTAP.Teacher@Naperville203.org ', 'Director'),
  'ASSIGNED', 'a teacher with an account gets access right away');
select is(public.assign_activity_editor('00000000-0000-4000-c000-000000000004', 'pgtap.newteacher@naperville203.org', 'Sponsor'),
  'INVITED', 'a teacher without an account is remembered');
select throws_ok(
  $$ select public.assign_activity_editor('00000000-0000-4000-c000-000000000004', 'pgtap.student1@stu.naperville203.org') $$,
  '23514', null, 'a student address can never be given access');
select throws_ok(
  $$ select public.assign_activity_editor('00000000-0000-4000-c000-000000000004', 'someone@gmail.com') $$,
  '23514', null, 'an outside address can never be given access');
select throws_ok(
  $$ insert into public.activity_staff_invites (activity_id, school_id, email)
     values ('00000000-0000-4000-c000-000000000004', '00000000-0000-4000-a000-000000000001', 'direct@naperville203.org') $$,
  '42501', null, 'waiting access is only created through assign_activity_editor');

select tests.act_as('10000000-0000-4000-8000-000000000004');
select isnt_empty(
  $$ update public.activity_profiles set typical_session = 'Rehearsal' where activity_id = '00000000-0000-4000-c000-000000000004' returning id $$,
  'the teacher can edit the activity they were given');
select is_empty(
  $$ update public.activity_profiles set typical_session = 'Nope' where activity_id = '00000000-0000-4000-c000-000000000001' returning id $$,
  'and no other activity');
select is_empty($$ select email from public.activity_staff_invites $$, 'teachers cannot see who else is waiting for access');
select tests.act_as('10000000-0000-4000-8000-000000000001');
select is_empty($$ select email from public.activity_staff_invites $$, 'students cannot see teachers waiting for access');

-- Someone who made a password account with the invited address gets nothing.
reset role;
select tests.make_user('10000000-0000-4000-8000-000000000021', 'pgtap.other@naperville203.org', 'Password Account', 'email');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select is(public.assign_activity_editor('00000000-0000-4000-c000-000000000004', 'pgtap.other@naperville203.org'), 'INVITED',
  'an account that has not joined the school is still waiting');
select tests.act_as('10000000-0000-4000-8000-000000000021');
select is_empty($$ select * from public.claim_school_memberships() $$, 'a password account cannot join the school');
reset role;
select is((select count(*)::int from public.activity_staff where user_id = '10000000-0000-4000-8000-000000000021'), 0, 'so it gets no access');

-- The invited teacher signs in with Google for the first time.
select tests.make_user('10000000-0000-4000-8000-000000000020', 'pgtap.newteacher@naperville203.org', 'New Teacher', 'google');
select tests.act_as('10000000-0000-4000-8000-000000000020');
select results_eq($$ select role::text from public.claim_school_memberships() $$, $$ values ('STAFF') $$, 'the new teacher joins as staff');
select results_eq(
  $$ select activity_id, title from public.activity_staff where user_id = '10000000-0000-4000-8000-000000000020' $$,
  $$ values ('00000000-0000-4000-c000-000000000004'::uuid, 'Sponsor') $$,
  'and can edit exactly the activity that was waiting for them');
reset role;
select is((select count(*)::int from public.activity_staff_invites where email = 'pgtap.newteacher@naperville203.org'), 0, 'nothing is left waiting');
select is((select created_by from public.activity_staff where user_id = '10000000-0000-4000-8000-000000000020'),
  '10000000-0000-4000-8000-000000000005'::uuid, 'the record still says which administrator gave the access');

-- ================================================================ who can import
select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok(
  $$ insert into public.directory_imports (school_id, file_name, file_kind, ai_allowed_at, source_text)
     values ('00000000-0000-4000-a000-000000000001', 'clubs.pdf', 'PDF', now(), 'text') $$,
  '42501', null, 'a teacher cannot import a directory');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok(
  $$ insert into public.directory_imports (school_id, file_name, file_kind, source_text)
     values ('00000000-0000-4000-a000-000000000001', 'clubs.pdf', 'PDF', 'text') $$,
  '23514', null, 'the AI cannot be used until the admin confirms the school allows it');
with made as (
  insert into public.directory_imports (school_id, file_name, file_kind, ai_allowed_at, source_text)
  values ('00000000-0000-4000-a000-000000000001', 'clubs.pdf', 'PDF', now(), 'Lines about clubs') returning id)
insert into ids select 'import', id from made;
insert into public.directory_import_items (import_id, school_id, position, name)
select (select v from ids where k = 'import'), '00000000-0000-4000-a000-000000000001', n, name
from (values (1, 'Pgtap Kite Club'), (2, 'Pgtap Unfinished Club'), (3, 'Pgtap Existing Club'), (4, 'Pgtap Skipped Club')) as x (n, name);
select throws_ok(
  $$ insert into public.directory_import_items (import_id, school_id, position, name)
     values ((select v from ids where k = 'import'), '00000000-0000-4000-a000-000000000001', 1, 'Pgtap Kite Club') $$,
  '23505', null, 'two open tabs cannot add the same clubs twice');

select tests.act_as('10000000-0000-4000-8000-000000000003');
select is_empty($$ select id from public.directory_imports $$, 'teachers cannot see imports');
select is_empty($$ select id from public.directory_import_items $$, 'or what was found');
select throws_ok($$ select * from public.claim_import_items((select v from ids where k = 'import'), 6) $$, '42501', null, 'or read clubs');
select tests.act_as('10000000-0000-4000-8000-000000000006');
select is_empty($$ select id from public.directory_imports where file_name = 'clubs.pdf' $$, 'another school''s admin cannot see them either');
select throws_ok($$ select public.remove_directory_import((select v from ids where k = 'import')) $$, '42501', null, 'or remove them');

-- ================================================================ reading: each club is handed out once
select tests.act_as('10000000-0000-4000-8000-000000000005');
-- Postgres picks a way to run a query from the table's statistics. These settings force the one that
-- would run a limited subquery once per club, and so hand out too many.
set local enable_hashjoin = off;
set local enable_mergejoin = off;
set local enable_hashagg = off;
set local enable_sort = off;
set local enable_material = off;
select is((select count(*)::int from public.claim_import_items((select v from ids where k = 'import'), 3)), 3, 'clubs are handed out in batches');
select is((select count(*)::int from public.claim_import_items((select v from ids where k = 'import'), 6)), 1, 'a second tab only gets what is left');
-- One stopped halfway five minutes ago; another went back because the AI service was busy.
reset role;
update public.directory_import_items set claimed_at = now() - interval '5 minutes' where import_id = (select v from ids where k = 'import') and position = 1;
select tests.act_as('10000000-0000-4000-8000-000000000005');
update public.directory_import_items set status = 'WAITING' where import_id = (select v from ids where k = 'import') and position = 2;
select results_eq(
  $$ select position, attempts from public.claim_import_items((select v from ids where k = 'import'), 6) order by position $$,
  $$ values (1, 2), (2, 1) $$, 'both are handed out again, and only the one that never finished is counted');
select is((select count(*)::int from public.claim_import_items((select v from ids where k = 'import'), 6)), 0, 'and then nothing is left to hand out');
reset enable_hashjoin;
reset enable_mergejoin;
reset enable_hashagg;
reset enable_sort;
reset enable_material;

-- What the app saves after reading a club.
create function pg_temp.answers(p_name text, p_profile jsonb, p_meetings jsonb default '[]') returns jsonb
language sql as $$
  select jsonb_build_object(
    'name', p_name,
    'activity_type_id', (select id from public.activity_types where school_id = '00000000-0000-4000-a000-000000000001' and code = 'CLUB'),
    'primary_category_id', (select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code = 'RECREATION'),
    'additional_category_ids', (select jsonb_agg(id) from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code = 'STEM'),
    'tags', '["kites"]'::jsonb, 'profile', p_profile, 'meetings', p_meetings,
    'events', '[{"title": "Kite Day", "event_type": "OTHER", "starts_at": "2027-04-10T15:00:00Z"}]'::jsonb);
$$;
grant execute on all functions in schema pg_temp to authenticated;

update public.directory_import_items set
  answers = pg_temp.answers(name,
    '{"summary": "We build and fly kites.", "team_format": "INDIVIDUAL", "natures": ["RECREATIONAL"], "service_hours": "NO",
      "sponsors": [{"name": "Teacher", "title": "Sponsor", "email": "pgtap.teacher@naperville203.org"}]}',
    '[{"recurrence_type": "MONTHLY", "weekdays": [3], "month_weeks": [2], "start_time": "15:30", "location": "Room 9"}]'),
  teachers = '[{"name": "Teacher", "title": "Sponsor", "email": "pgtap.teacher@naperville203.org", "include": true},
               {"name": "Kite Expert", "title": null, "email": "pgtap.kites@naperville203.org", "include": true},
               {"name": "Not This One", "title": null, "email": "pgtap.no@naperville203.org", "include": false}]'
where import_id = (select v from ids where k = 'import') and position = 1;
-- No schedule, so it can't be published yet.
update public.directory_import_items set
  answers = pg_temp.answers(name, '{"summary": "Nobody wrote when this meets.", "team_format": "BOTH"}'),
  teachers = '[{"name": "Teacher", "title": null, "email": "pgtap.teacher@naperville203.org", "include": true}]'
where import_id = (select v from ids where k = 'import') and position = 2;
update public.directory_import_items set answers = pg_temp.answers(name, '{"summary": "Skipped.", "team_format": "TEAM"}')
where import_id = (select v from ids where k = 'import') and position = 4;

insert into ids
select 'item' || position, id from public.directory_import_items where import_id = (select v from ids where k = 'import');
insert into ids select 'kite', public.set_import_item_target((select v from ids where k = 'item1'));
insert into ids select 'unfinished', public.set_import_item_target((select v from ids where k = 'item2'));
insert into ids select 'skipped', public.set_import_item_target((select v from ids where k = 'item4'));

select results_eq(
  $$ select p.status::text, p.summary, p.service_hours::text, (p.imported_at is not null), a.tags
     from public.activity_profiles p join public.activities a on a.id = p.activity_id where p.activity_id = (select v from ids where k = 'kite') $$,
  $$ values ('DRAFT', 'We build and fly kites.', 'NO', true, array['kites']) $$,
  'a club that was read becomes a hidden draft with its answers');
select results_eq(
  $$ select recurrence_type::text, month_weeks, start_time, end_time, location from public.recurring_meetings where activity_id = (select v from ids where k = 'kite') $$,
  $$ values ('MONTHLY', array[2]::smallint[], '15:30'::time, null::time, 'Room 9') $$, 'including when it meets');
select results_eq(
  $$ select attendance_requirement::text from public.recurring_meetings where activity_id = (select v from ids where k = 'kite')
     union all select attendance_requirement::text from public.activity_events where activity_id = (select v from ids where k = 'kite') $$,
  $$ values ('VARIES'), ('VARIES') $$, 'and nothing is claimed about attendance, which the document does not mention');
select tests.act_as('10000000-0000-4000-8000-000000000001');
select is_empty($$ select id from public.activities where name like 'Pgtap%' $$, 'students cannot see imported drafts');
select tests.act_as('10000000-0000-4000-8000-000000000004');
select is_empty($$ select id from public.activities where name like 'Pgtap%' $$, 'teachers get nothing until the admin publishes');

-- ================================================================ an activity that was already there
select tests.act_as('10000000-0000-4000-8000-000000000005');
insert into ids select 'existing', public.create_activity_draft('00000000-0000-4000-a000-000000000001', 'Pgtap Existing Club',
  (select id from public.activity_types where school_id = '00000000-0000-4000-a000-000000000001' and code = 'CLUB'),
  (select id from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and code = 'ARTS'));
update public.activity_profiles set summary = 'What the teacher typed.', team_format = 'TEAM', join_type = 'TRYOUT', schedule_notes = 'Ask in room 5.',
  student_leaders = '[{"name": "Avery Stone", "title": "President", "email": "avery@stu.naperville203.org"}]'
where activity_id = (select v from ids where k = 'existing');
update public.activity_profiles set status = 'PUBLISHED' where activity_id = (select v from ids where k = 'existing');
update public.directory_import_items set
  answers = pg_temp.answers(name,
    '{"summary": "What the document says.", "team_format": "INDIVIDUAL", "join_type": "OTHER", "join_type_other": "Ask Ms. Test", "service_hours": "YES", "approx_participants": 20}',
    '[{"recurrence_type": "WEEKLY", "weekdays": [1], "start_time": "15:15"}]')
where id = (select v from ids where k = 'item3');
select throws_ok(
  $$ select public.set_import_item_target((select v from ids where k = 'item3'), '00000000-0000-4000-c000-000000000101') $$,
  '23514', null, 'an import cannot point at another school''s activity');
select public.set_import_item_target((select v from ids where k = 'item3'), (select v from ids where k = 'existing'));
select is((select service_hours::text from public.activity_profiles where activity_id = (select v from ids where k = 'existing')), null,
  'nothing on the site changes before the admin publishes');

-- ================================================================ publishing
select results_eq(
  $$ select i.position, f.ok, f.error_message from public.finish_import_items((select v from ids where k = 'import'),
       array(select id from public.directory_import_items where position in (1, 2, 3)), true) f
     join public.directory_import_items i on i.id = f.item_id order by 1 $$,
  $$ values (1, true, null::text), (2, false, 'Some required information is missing: meeting_schedule'), (3, true, null) $$,
  'finished clubs are published, and one with missing answers says what is missing');
select is(
  (select count(*)::int from public.activity_profiles
   where activity_id in (select v from ids where k in ('kite', 'existing')) and status = 'PUBLISHED' and last_verified_at <= imported_at),
  2, 'their teachers are still asked to check the page');
select results_eq(
  $$ select status::text from public.directory_import_items where import_id = (select v from ids where k = 'import') order by position $$,
  $$ values ('PUBLISHED'), ('READY'), ('PUBLISHED'), ('READY') $$, 'the unfinished club is still waiting');

reset role;
select results_eq(
  $$ select 'has', u.email from public.activity_staff s join public.user_profiles u on u.id = s.user_id where s.activity_id = (select v from ids where k = 'kite')
     union all select 'waits', email from public.activity_staff_invites where activity_id = (select v from ids where k = 'kite') order by 1 $$,
  $$ values ('has', 'pgtap.teacher@naperville203.org'), ('waits', 'pgtap.kites@naperville203.org') $$,
  'only the teachers the admin left ticked get access');
select is((select count(*)::int from public.activity_staff where activity_id = (select v from ids where k = 'unfinished')), 0,
  'a club that could not be published gives nobody access');

select results_eq(
  $$ select summary, team_format::text, join_type::text, join_type_other, service_hours::text, approx_participants, schedule_notes, status::text
     from public.activity_profiles where activity_id = (select v from ids where k = 'existing') $$,
  $$ values ('What the teacher typed.', 'TEAM', 'TRYOUT', null::text, 'YES', 20, 'Ask in room 5.', 'PUBLISHED') $$,
  'only blanks are filled in: what the teacher typed stays, and their "Tryout" gets no explanation of "Other"');
select is((select count(*)::int from public.recurring_meetings where activity_id = (select v from ids where k = 'existing')), 0,
  'the teacher''s own schedule stays');

select tests.act_as('10000000-0000-4000-8000-000000000001');
select results_eq($$ select name from public.activities where name like 'Pgtap%' order by name $$,
  $$ values ('Pgtap Existing Club'), ('Pgtap Kite Club') $$, 'students see the published clubs and not the unfinished one');

-- ================================================================ replacing on purpose
select tests.act_as('10000000-0000-4000-8000-000000000005');
with made as (
  insert into public.directory_imports (school_id, file_name, file_kind, reader, source_text)
  values ('00000000-0000-4000-a000-000000000001', 'clubs-2.pdf', 'PDF', 'PRACTICE', 'More lines') returning id)
insert into ids select 'import2', id from made;
insert into public.directory_import_items (import_id, school_id, position, name)
values ((select v from ids where k = 'import2'), '00000000-0000-4000-a000-000000000001', 1, 'Pgtap Existing Club');
update public.directory_import_items set answers = pg_temp.answers(name,
  '{"summary": "What the document says.", "team_format": "INDIVIDUAL", "join_type": "OPEN",
    "student_leaders": [{"name": "avery stone", "title": "Captain"}, {"name": "Riley Marsh", "title": null}]}',
  '[{"recurrence_type": "WEEKLY", "weekdays": [1], "start_time": "15:15"}]')
where import_id = (select v from ids where k = 'import2');
select public.set_import_item_target(id, (select v from ids where k = 'existing'), true)
from public.directory_import_items where import_id = (select v from ids where k = 'import2');
select results_eq(
  $$ select f.ok from public.finish_import_items((select v from ids where k = 'import2'),
       array(select id from public.directory_import_items where import_id = (select v from ids where k = 'import2')), true) f $$,
  $$ values (true) $$, 'an admin can choose the document''s version');
select results_eq(
  $$ select p.summary, p.team_format::text, p.join_type::text, p.service_hours::text, p.schedule_notes, m.weekdays
     from public.activity_profiles p join public.recurring_meetings m on m.profile_id = p.id
     where p.activity_id = (select v from ids where k = 'existing') $$,
  $$ values ('What the document says.', 'TEAM', 'OPEN', 'YES', null::text, array[1]::smallint[]) $$,
  'the document''s answers replace the old ones; answers it does not have, and the format the AI guessed, do not');
select is(
  (select student_leaders from public.activity_profiles where activity_id = (select v from ids where k = 'existing')),
  '[{"name": "avery stone", "title": "Captain", "email": "avery@stu.naperville203.org"}, {"name": "Riley Marsh", "title": null}]'::jsonb,
  'a student leader''s email that staff typed stays, since a document never has one');
select results_eq(
  $$ select status::text, source_text from public.directory_imports where id = (select v from ids where k = 'import2') $$,
  $$ values ('DONE', null::text) $$, 'when every club is dealt with, the document''s text is erased');

-- ================================================================ handing over, taken-down clubs, cleaning up
select results_eq(
  $$ select f.ok from public.finish_import_items((select v from ids where k = 'import'), array[(select v from ids where k = 'item2')], false) f $$,
  $$ values (true) $$, 'an unfinished club can be handed to its teacher');
select tests.act_as('10000000-0000-4000-8000-000000000004');
select results_eq(
  $$ select status::text from public.activity_profiles where activity_id = (select v from ids where k = 'unfinished') $$,
  $$ values ('DRAFT') $$, 'the teacher gets it as a draft to finish');

select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok(
  $$ delete from public.directory_imports where id = (select v from ids where k = 'import') $$,
  '42501', null, 'imports are only removed through remove_directory_import');
select is(public.remove_directory_import((select v from ids where k = 'import')), 1, 'removing an import removes its leftover draft');
select results_eq($$ select name from public.activities where name like 'Pgtap%' order by name $$,
  $$ values ('Pgtap Existing Club'), ('Pgtap Kite Club'), ('Pgtap Unfinished Club') $$,
  'and keeps published clubs and the one a teacher already has');

-- ================================================================ this year's document on last year's pages
select tests.act_as_server();
update public.activity_profiles set carried_over_at = now() - interval '30 days', last_verified_at = null, imported_at = null
where activity_id in (select id from public.activities where name like 'Pgtap%');
select tests.act_as('10000000-0000-4000-8000-000000000005');
with made as (
  insert into public.directory_imports (school_id, file_name, file_kind, reader, source_text)
  values ('00000000-0000-4000-a000-000000000001', 'clubs-3.pdf', 'PDF', 'PRACTICE', 'More lines') returning id)
insert into ids select 'import3', id from made;
insert into public.directory_import_items (import_id, school_id, position, name)
select (select v from ids where k = 'import3'), '00000000-0000-4000-a000-000000000001', n, name
from unnest(array['Pgtap Existing Club', 'Pgtap Kite Club', 'Pgtap Unfinished Club']) with ordinality as c (name, n);
-- The first two replace what is on the page, but only the first one knows days and times. The third fills in blanks.
update public.directory_import_items set
  answers = pg_temp.answers(name, '{"summary": "This year.", "team_format": "TEAM", "schedule_notes": " "}',
    case when position = 2 then '[]' else '[{"recurrence_type": "WEEKLY", "weekdays": [2], "start_time": "15:45"}]'::jsonb end),
  teachers = case when position = 1 then '[{"name": "Sponsor", "title": null, "email": "pgtap.sponsor@naperville203.org", "include": true}]' else '[]'::jsonb end
where import_id = (select v from ids where k = 'import3');
select public.set_import_item_target(i.id, a.id, i.position < 3)
from public.directory_import_items i join public.activities a on a.name = i.name where i.import_id = (select v from ids where k = 'import3');
update public.school_memberships set is_active = false where user_id = '10000000-0000-4000-8000-000000000003';
select results_eq(
  $$ select i.position, f.ok, f.error_message from public.finish_import_items((select v from ids where k = 'import3'),
       array(select id from public.directory_import_items where import_id = (select v from ids where k = 'import3')), true) f
     join public.directory_import_items i on i.id = f.item_id order by 1 $$,
  $$ values (1, false, 'The access of pgtap.sponsor@naperville203.org is turned off. Turn it back on first, on the People page.'), (2, true, null::text), (3, true, null) $$,
  'a club of a teacher whose access is turned off says so instead of being published');
select is_empty(
  $$ select 1 from public.activity_staff_invites where email = 'pgtap.sponsor@naperville203.org'
     union all select 1 from public.activity_profiles where activity_id = (select v from ids where k = 'existing') and imported_at is not null $$,
  'nothing changes for that club, and the teacher is not listed as someone who has never signed in');
update public.school_memberships set is_active = true where user_id = '10000000-0000-4000-8000-000000000003';
select results_eq(
  $$ select f.ok from public.finish_import_items((select v from ids where k = 'import3'),
       array(select id from public.directory_import_items where import_id = (select v from ids where k = 'import3')), true) f $$,
  $$ values (true) $$, 'with the access back on, it is published');
select results_eq(
  $$ select a.name, p.carried_over_at is null, p.imported_at is not null, p.last_verified_at
     from public.activity_profiles p join public.activities a on a.id = p.activity_id where a.name like 'Pgtap%' order by 1 $$,
  $$ values ('Pgtap Existing Club', true, true, null::timestamptz), ('Pgtap Kite Club', false, true, null), ('Pgtap Unfinished Club', false, true, now()) $$,
  'only a page with new days and times is not last school year''s anymore');

select * from finish();
rollback;
