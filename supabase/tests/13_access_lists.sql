-- The lists behind the reading rules (what someone may see, all at once) must always agree with the
-- checks behind the changing rules (one row at a time).
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);
select tests.setup();

-- More than the examples have: a page of last year, and a club that is gone.
insert into public.academic_years (id, school_id, label, start_date, end_date, is_current)
  values ('00000000-0000-4000-b000-0000000000f1', '00000000-0000-4000-a000-000000000001', '2024-2025', '2024-08-14', '2025-05-28', false);
insert into public.activity_profiles (id, school_id, activity_id, academic_year_id, status, summary)
  values ('00000000-0000-4000-d000-0000000000f1', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-b000-0000000000f1', 'PUBLISHED', 'Last time');
insert into public.recurring_meetings (school_id, activity_id, profile_id, title, weekdays, start_time, end_time)
  values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-0000000000f1', 'Old practice', '{1}', '15:30', '17:00');
insert into public.activities (id, school_id, slug, name, activity_type_id, is_retired)
  select '00000000-0000-4000-c000-0000000000f2', school_id, 'gone-club', 'Gone Club', activity_type_id, true from public.activities where id = '00000000-0000-4000-c000-000000000001';
insert into public.activity_profiles (id, school_id, activity_id, academic_year_id, status, summary)
  select '00000000-0000-4000-d000-0000000000f2', school_id, '00000000-0000-4000-c000-0000000000f2', academic_year_id, 'PUBLISHED', 'Gone' from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001';
-- And a teacher whose access was turned off.
select tests.make_user('10000000-0000-4000-8000-000000000009', 'pgtap.former@naperville203.org', 'Former Teacher');
insert into public.school_memberships (school_id, user_id, role) values ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000009', 'STAFF');
insert into public.activity_staff (activity_id, user_id, school_id) values ('00000000-0000-4000-c000-000000000001', '10000000-0000-4000-8000-000000000009', '00000000-0000-4000-a000-000000000001');
update public.school_memberships set is_active = false where user_id = '10000000-0000-4000-8000-000000000009';

create temporary table every_club as select id from public.activities;
grant select on every_club to authenticated;

select tests.act_as('10000000-0000-4000-8000-000000000001');
select is_empty($$ select id from every_club where private.can_view_activity(id) is distinct from (id in (select private.viewable_clubs())) $$, 'student: the list and the check for seeing a club agree');
select is_empty($$ select id from every_club where private.can_edit_activity(id) is distinct from (id in (select private.editable_clubs())) $$, 'student: the list and the check for changing a club agree');
select is_empty('select private.editable_clubs()', 'a student can change nothing');
select is_empty($$ select 1 from public.activities where id = '00000000-0000-4000-c000-0000000000f2' $$, 'a student does not see a club that is gone');
select is_empty($$ select 1 from public.activity_profiles where id in ('00000000-0000-4000-d000-0000000000f1', '00000000-0000-4000-d000-0000000000f2') $$, 'nor its page, nor the page of another year');
select is_empty($$ select 1 from public.recurring_meetings where profile_id = '00000000-0000-4000-d000-0000000000f1' $$, 'nor the meetings of another year');

select tests.act_as('10000000-0000-4000-8000-000000000003');
select is_empty($$ select id from every_club where private.can_view_activity(id) is distinct from (id in (select private.viewable_clubs())) $$, 'teacher: the list and the check for seeing a club agree');
select is_empty($$ select id from every_club where private.can_edit_activity(id) is distinct from (id in (select private.editable_clubs())) $$, 'teacher: the list and the check for changing a club agree');
select results_eq('select private.editable_clubs()', $$ values ('00000000-0000-4000-c000-000000000001'::uuid) $$, 'a teacher can change their own club');
select isnt_empty($$ select 1 from public.activity_profiles where id = '00000000-0000-4000-d000-0000000000f1' $$, 'and sees its page of another year');
select isnt_empty($$ select 1 from public.recurring_meetings where profile_id = '00000000-0000-4000-d000-0000000000f1' $$, 'with its meetings');

select tests.act_as('10000000-0000-4000-8000-000000000004');
select is_empty($$ select id from every_club where private.can_view_activity(id) is distinct from (id in (select private.viewable_clubs())) $$, 'teacher without a club: the list and the check for seeing a club agree');
select is_empty('select private.editable_clubs()', 'a teacher without a club can change nothing');

select tests.act_as('10000000-0000-4000-8000-000000000005');
select is_empty($$ select id from every_club where private.can_view_activity(id) is distinct from (id in (select private.viewable_clubs())) $$, 'administrator: the list and the check for seeing a club agree');
select is_empty($$ select id from every_club where private.can_edit_activity(id) is distinct from (id in (select private.editable_clubs())) $$, 'administrator: the list and the check for changing a club agree');
select isnt_empty($$ select 1 from public.activities where id = '00000000-0000-4000-c000-0000000000f2' $$, 'an administrator sees a club that is gone');
select is_empty($$ select 1 from public.activities where school_id <> '00000000-0000-4000-a000-000000000001' $$, 'but nothing of another school');

select tests.act_as('10000000-0000-4000-8000-000000000006');
select is_empty($$ select id from every_club where private.can_view_activity(id) is distinct from (id in (select private.viewable_clubs())) $$, 'administrator of the other school: the lists agree');
select is_empty($$ select 1 from public.activity_profiles where school_id = '00000000-0000-4000-a000-000000000001' $$, 'and hold nothing of this school');

-- Access that was turned off.
select tests.act_as('10000000-0000-4000-8000-000000000009');
select is_empty('select private.my_schools()', 'someone whose access is off belongs to no school');
select is_empty('select private.my_clubs()', 'and runs no club, even while still listed as its teacher');
select is_empty('select private.viewable_clubs()', 'and sees no club');
select is_empty('select private.viewable_profiles()', 'and no page');

-- No school at all, and nobody.
select tests.act_as('10000000-0000-4000-8000-000000000008');
select is_empty('select private.viewable_clubs()', 'an outsider sees no club');
select is_empty('select id from public.activities', 'not even when asking for all of them');
select tests.act_as_anon();
select throws_ok('select private.viewable_clubs()', '42501', null, 'visitors who are not signed in cannot use the lists');
select throws_ok('select id from public.activities', '42501', null, 'nor see any club');

select * from finish();
rollback;
