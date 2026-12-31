-- Tools for administrators: who has access, invitations, deleting a club, categories and formats, and the
-- history. Uses Science Olympiad (…0001, published, the sponsor's), Science Bowl (…0002, published),
-- Key Club (…0003, waiting for review) and Drama Club (…0004, a draft nobody runs).
begin;
select plan(107);
select tests.setup();
delete from public.activity_log;
delete from public.activity_staff_invites;

-- ------------------------------------------------------------------ who has access
select tests.act_as('10000000-0000-4000-8000-000000000005');
select lives_ok(
  $$ update public.school_memberships set role = 'ADMIN' where user_id = '10000000-0000-4000-8000-000000000004' $$,
  'an administrator can make a teacher an administrator');
select tests.act_as('10000000-0000-4000-8000-000000000004');
select lives_ok($$ select public.assign_activity_editor('00000000-0000-4000-c000-000000000004', 'pgtap.sponsor@naperville203.org') $$,
  'who can use the admin tools right away');
select throws_ok(
  $$ update public.school_memberships set role = 'STAFF' where user_id = '10000000-0000-4000-8000-000000000004' $$,
  '42501', 'You cannot remove your own admin access.', 'nobody can remove their own admin access');
select throws_ok(
  $$ update public.school_memberships set is_active = false where user_id = '10000000-0000-4000-8000-000000000004' $$,
  '42501', 'You cannot remove your own admin access.', 'or turn off their own access');

select tests.act_as('10000000-0000-4000-8000-000000000005');
select lives_ok(
  $$ update public.school_memberships set role = 'STAFF' where user_id = '10000000-0000-4000-8000-000000000004' $$,
  'an administrator can take the admin access of someone else back');
select is((select role::text from public.school_memberships where user_id = '10000000-0000-4000-8000-000000000004'), 'STAFF', 'and it is gone');
select throws_ok(
  $$ update public.school_memberships set role = 'ADMIN' where user_id = '10000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'a student can never become an administrator');
select throws_ok(
  $$ update public.school_memberships set role = 'STAFF' where user_id = '10000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'or a member of the staff');
select throws_ok(
  $$ update public.school_memberships set role = 'STUDENT' where user_id = '10000000-0000-4000-8000-000000000004' $$,
  '42501', null, 'and staff never become students');
select throws_ok(
  $$ insert into public.school_memberships (school_id, user_id, role)
     values ('00000000-0000-4000-a000-000000000001', '10000000-0000-4000-8000-000000000008', 'STAFF') $$,
  '42501', null, 'an administrator cannot add someone from outside the school');
select throws_ok(
  $$ delete from public.school_memberships where user_id = '10000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'or delete a membership, which would come back with the next sign-in');

update public.school_memberships set is_active = false
where user_id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000007');
select results_eq(
  $$ select user_id from public.school_memberships where not is_active and user_id::text like '10000000-%' order by 1 $$,
  $$ values ('10000000-0000-4000-8000-000000000001'::uuid), ('10000000-0000-4000-8000-000000000003') $$,
  'an administrator can turn off the access of a student and a teacher, but only at their own school');
select tests.act_as('10000000-0000-4000-8000-000000000001');
select is_empty($$ select 1 from public.activities $$, 'without access a student sees no clubs');
select results_eq($$ select is_active from public.claim_school_memberships() $$, $$ values (false) $$, 'and signing in again does not help');
select tests.act_as('10000000-0000-4000-8000-000000000003');
update public.activity_profiles set summary = 'Changed.' where id = '00000000-0000-4000-d000-000000000001';
reset role;
select isnt((select summary from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001'), 'Changed.',
  'a teacher without access cannot change their club');
select tests.act_as('10000000-0000-4000-8000-000000000005');
update public.school_memberships set is_active = true where user_id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003');
select tests.act_as('10000000-0000-4000-8000-000000000003');
update public.activity_profiles set summary = 'Changed.' where id = '00000000-0000-4000-d000-000000000001';
reset role;
select is((select summary from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001'), 'Changed.',
  'with the access, the teacher also has the club back');

-- ------------------------------------------------------------------ settings of the school
select tests.act_as('10000000-0000-4000-8000-000000000005');
select lives_ok(
  $$ update public.schools set name = 'Naperville North', require_review = false, staff_can_create_activities = false where slug = 'nnhs' $$,
  'an administrator can change the name and the two rules');
select throws_ok($$ update public.schools set staff_email_domains = array['gmail.com'] where slug = 'nnhs' $$, '42501', null,
  'but not which email addresses belong to the staff');
select throws_ok($$ update public.schools set student_email_domains = array['gmail.com'] where slug = 'nnhs' $$, '42501', null, 'or to students');
select throws_ok($$ update public.schools set timezone = 'UTC' where slug = 'nnhs' $$, '42501', null, 'or the time zone');

-- ------------------------------------------------------------------ teachers who haven't signed in yet
select public.assign_activity_editor('00000000-0000-4000-c000-000000000001', 'pgtap.new@naperville203.org', 'Sponsor');
select public.assign_activity_editor('00000000-0000-4000-c000-000000000002', 'pgtap.new@naperville203.org', 'Coach');
select is_empty($$ select 1 from public.activity_staff_invites where invited_at is not null $$, 'nobody has written to the new teacher yet');
select lives_ok($$ update public.activity_staff_invites set invited_at = now() where email = 'pgtap.new@naperville203.org' $$,
  'an administrator can note that they did');
select throws_ok($$ update public.activity_staff_invites set email = 'someone.else@naperville203.org' $$, '42501', null, 'and nothing else');

select is(
  public.create_staff_invitation('00000000-0000-4000-a000-000000000001', 'pgtap.new@naperville203.org',
    encode(sha256('first-secret'::bytea), 'hex')),
  now() + interval '30 days', 'an invitation link works for 30 days');
select throws_ok(
  $$ select public.create_staff_invitation('00000000-0000-4000-a000-000000000001', 'pgtap.sponsor@naperville203.org', repeat('a', 64)) $$,
  '23514', null, 'there is no link for someone who has an account');
select throws_ok(
  $$ select public.create_staff_invitation('00000000-0000-4000-a000-000000000002', 'pgtap.new@naperville203.org', repeat('a', 64)) $$,
  '42501', null, 'or from an administrator of another school');
select throws_ok(
  $$ select public.create_staff_invitation('00000000-0000-4000-a000-000000000001', 'pgtap.new@naperville203.org', 'first-secret') $$,
  '23514', null, 'the secret itself is never stored, only its fingerprint');
select throws_ok($$ select * from public.staff_invitations $$, '42501', null, 'not even an administrator can read the links');
select is(public.check_staff_invitation('00000000-0000-4000-a000-000000000001', 'first-secret'), 'OTHER_ACCOUNT',
  'someone else who opens the link is told so');

select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok(
  $$ select public.create_staff_invitation('00000000-0000-4000-a000-000000000001', 'pgtap.new@naperville203.org', repeat('b', 64)) $$,
  '42501', null, 'a teacher cannot invite others');
update public.activity_staff_invites set invited_at = null;
reset role;
select is((select count(*)::int from public.activity_staff_invites where invited_at is null), 0, 'or change the list of who is waiting');

-- Someone with the right address, who hasn't confirmed it.
select tests.make_user('10000000-0000-4000-8000-000000000009', 'pgtap.new@naperville203.org', 'New Teacher');
update auth.users set email_confirmed_at = null where id = '10000000-0000-4000-8000-000000000009';
select tests.act_as('10000000-0000-4000-8000-000000000009');
select is(public.check_staff_invitation('00000000-0000-4000-a000-000000000001', 'first-secret'), 'OTHER_ACCOUNT',
  'an address that was never confirmed does not count');
reset role;
update auth.users set email_confirmed_at = now() where id = '10000000-0000-4000-8000-000000000009';
select tests.act_as('10000000-0000-4000-8000-000000000009');
select is(public.check_staff_invitation('00000000-0000-4000-a000-000000000001', 'first-secret'), 'VALID', 'the invited teacher is recognized');
select is(public.check_staff_invitation('00000000-0000-4000-a000-000000000001', 'second-secret'), 'UNKNOWN', 'a wrong link is not');
select is(public.check_staff_invitation('00000000-0000-4000-a000-000000000002', 'first-secret'), 'UNKNOWN', 'nor is the link at another school');
select is_empty($$ select 1 from public.school_memberships $$, 'the link itself gives no access');
select results_eq($$ select role::text from public.claim_school_memberships() $$, $$ values ('STAFF') $$, 'signing in with the school address does');
select is((select count(*)::int from public.activity_staff where user_id = '10000000-0000-4000-8000-000000000009'), 2, 'and the clubs are there');
reset role;
update public.staff_invitations set expires_at = now() - interval '1 minute';
select tests.act_as('10000000-0000-4000-8000-000000000009');
select is(public.check_staff_invitation('00000000-0000-4000-a000-000000000001', 'first-secret'), 'EXPIRED', 'after 30 days the link is expired');

-- ------------------------------------------------------------------ a typo in the address of a waiting teacher
select tests.act_as('10000000-0000-4000-8000-000000000005');
select public.assign_activity_editor('00000000-0000-4000-c000-000000000001', 'pgtap.tpyo@naperville203.org', 'Sponsor');
select public.assign_activity_editor('00000000-0000-4000-c000-000000000002', 'pgtap.tpyo@naperville203.org', 'Coach');
select public.create_staff_invitation('00000000-0000-4000-a000-000000000001', 'pgtap.tpyo@naperville203.org', repeat('c', 64));
update public.activity_profiles
set sponsors = '[{"name":"First Person","title":"Sponsor","email":"first@naperville203.org"},{"name":"New Teacher","title":"Coach","email":"PGTAP.tpyo@naperville203.org"}]'
where id = '00000000-0000-4000-d000-000000000002';
select throws_ok($$ select public.fix_teacher_email('00000000-0000-4000-a000-000000000001', 'pgtap.tpyo@naperville203.org', 'pgtap.typo@gmail.com') $$,
  '23514', null, 'the new address has to be a staff address of the school');
select throws_ok($$ select public.fix_teacher_email('00000000-0000-4000-a000-000000000001', 'pgtap.tpyo@naperville203.org', 'pgtap.tpyo@naperville203.org') $$,
  '23514', null, 'and another one');
select throws_ok($$ select public.fix_teacher_email('00000000-0000-4000-a000-000000000001', 'nobody@naperville203.org', 'pgtap.typo@naperville203.org') $$,
  '23514', null, 'of a teacher who is waiting');
-- The same teacher in an import that isn't finished, and in one that is.
reset role;
insert into public.directory_imports (id, school_id, file_name, file_kind, status, reader) values
  ('00000000-0000-4000-e000-000000000008', '00000000-0000-4000-a000-000000000001', 'open.pdf', 'PDF', 'CHECKING', 'PRACTICE'),
  ('00000000-0000-4000-e000-000000000009', '00000000-0000-4000-a000-000000000001', 'done.pdf', 'PDF', 'DONE', 'PRACTICE');
insert into public.directory_import_items (import_id, school_id, position, name, status, teachers, answers)
select i.id, '00000000-0000-4000-a000-000000000001', n, 'Club', 'READY',
  case when n = 1 then '[{"name":"New Teacher","title":null,"email":"pgtap.tpyo@naperville203.org","include":true}]' else '[]'::jsonb end,
  case when n = 1 then '{"name":"Club","profile":{"sponsors":[{"name":"New Teacher","title":null,"email":"pgtap.tpyo@naperville203.org"}]}}'::jsonb end
from public.directory_imports i cross join generate_series(1, 2) as n where i.id in ('00000000-0000-4000-e000-000000000008', '00000000-0000-4000-e000-000000000009');
update public.directory_imports
set source_text = E'Kite Club\nSponsor: New Teacher (PGTAP.Tpyo@Naperville203.org), pgtap.tpyo@naperville203.org.\nChess Club\nCoach: Jo, jo.pgtap.tpyo@naperville203.org'
where id = '00000000-0000-4000-e000-000000000008';
insert into public.directory_imports (id, school_id, file_name, file_kind, status, reader, source_text) values
  ('00000000-0000-4000-e000-000000000007', '00000000-0000-4000-a000-000000000002', 'other.pdf', 'PDF', 'READING', 'PRACTICE', 'pgtap.tpyo@naperville203.org');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select is(public.fix_teacher_email('00000000-0000-4000-a000-000000000001', 'pgtap.tpyo@naperville203.org', ' Pgtap.Typo@naperville203.org '),
  'INVITED', 'an administrator can correct the address');
select results_eq(
  $$ select right(import_id::text, 1), teachers -> 0 ->> 'email', answers #>> '{profile,sponsors,0,email}' from public.directory_import_items
     where import_id in ('00000000-0000-4000-e000-000000000008', '00000000-0000-4000-e000-000000000009') order by import_id, position $$,
  $$ values ('8', 'pgtap.typo@naperville203.org', 'pgtap.typo@naperville203.org'), ('8', null, null),
     ('9', 'pgtap.tpyo@naperville203.org', 'pgtap.tpyo@naperville203.org'), ('9', null, null) $$,
  'an import that isn''t finished doesn''t bring the old address back');
select is(
  (select source_text from public.directory_imports where id = '00000000-0000-4000-e000-000000000008'),
  E'Kite Club\nSponsor: New Teacher (pgtap.typo@naperville203.org), pgtap.typo@naperville203.org.\nChess Club\nCoach: Jo, jo.pgtap.tpyo@naperville203.org',
  'also not with clubs that are read later: the document says the new one, and other addresses stay as they are');
select results_eq(
  $$ select activity_id, email, title from public.activity_staff_invites order by 1 $$,
  $$ values ('00000000-0000-4000-c000-000000000001'::uuid, 'pgtap.typo@naperville203.org', 'Sponsor'),
     ('00000000-0000-4000-c000-000000000002', 'pgtap.typo@naperville203.org', 'Coach') $$,
  'for all clubs of the teacher, who keeps the title');
select is(
  (select sponsors from public.activity_profiles where id = '00000000-0000-4000-d000-000000000002'),
  '[{"name":"First Person","title":"Sponsor","email":"first@naperville203.org"},{"name":"New Teacher","title":"Coach","email":"pgtap.typo@naperville203.org"}]'::jsonb,
  'also where students see it on the page of the club');
reset role;
select is((select source_text from public.directory_imports where id = '00000000-0000-4000-e000-000000000007'), 'pgtap.tpyo@naperville203.org', 'and so do other schools');
select is_empty($$ select 1 from public.staff_invitations where email = 'pgtap.tpyo@naperville203.org' $$, 'the link to the wrong address is gone');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select is(public.fix_teacher_email('00000000-0000-4000-a000-000000000001', 'pgtap.typo@naperville203.org', 'pgtap.teacher@naperville203.org'),
  'ASSIGNED', 'if the right address has an account, that teacher gets the clubs right away');
select is((select count(*)::int from public.activity_staff where user_id = '10000000-0000-4000-8000-000000000004'), 2, 'all of them');
select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.fix_teacher_email('00000000-0000-4000-a000-000000000001', 'pgtap.typo@naperville203.org', 'pgtap.sponsor@naperville203.org') $$,
  '42501', null, 'a teacher cannot take over clubs this way');
reset role;
delete from public.directory_imports where id::text like '00000000-0000-4000-e000-00000000000_';
select tests.act_as('10000000-0000-4000-8000-000000000003');

-- ------------------------------------------------------------------ deleting a club that was added by mistake
select throws_ok($$ select public.delete_activity('00000000-0000-4000-c000-000000000004') $$, '42501', null, 'a teacher cannot delete a club');
select throws_ok($$ select public.check_delete_activity('00000000-0000-4000-c000-000000000001') $$, '42501', null, 'or ask whether it can be deleted');
select tests.act_as('10000000-0000-4000-8000-000000000006');
select throws_ok($$ select public.delete_activity('00000000-0000-4000-c000-000000000004') $$, '42501', null, 'nor can the administrator of another school');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok($$ delete from public.activities where id = '00000000-0000-4000-c000-000000000004' $$, '42501', null, 'nobody deletes one directly');
select throws_ok($$ select public.delete_activity('00000000-0000-4000-c000-000000000001') $$, '23514', null, 'a club that students can see stays');
update public.activity_profiles set status = 'INACTIVE' where id = '00000000-0000-4000-d000-000000000001';
reset role;
update public.activity_profiles set published_at = now() - interval '1 day' where id = '00000000-0000-4000-d000-000000000001';
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok($$ select public.delete_activity('00000000-0000-4000-c000-000000000001') $$, '23514', null, 'and so does one that they have seen before');
select matches(public.check_delete_activity('00000000-0000-4000-c000-000000000001'), '^Students have seen this club', 'the site can ask that before it deletes the picture');
reset role;
insert into public.directory_imports (id, school_id, file_name, file_kind, status, reader)
values ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-a000-000000000001', 'list.pdf', 'PDF', 'CHECKING', 'PRACTICE');
insert into public.directory_import_items (import_id, school_id, position, name, status, mode, activity_id)
values ('00000000-0000-4000-e000-000000000001', '00000000-0000-4000-a000-000000000001', 1, 'Drama Club', 'READY', 'NEW', '00000000-0000-4000-c000-000000000004');
create temporary table answer (status public.import_item_status, reason text);
grant all on answer to authenticated;
create function pg_temp.ask(p_status public.import_item_status, p_import public.import_status) returns text language plpgsql as $$
declare v_reason text;
begin
  perform set_config('role', 'none', true);
  update public.directory_import_items set status = p_status where import_id = '00000000-0000-4000-e000-000000000001';
  update public.directory_imports set status = p_import where id = '00000000-0000-4000-e000-000000000001';
  perform tests.act_as('10000000-0000-4000-8000-000000000005');
  v_reason := public.check_delete_activity('00000000-0000-4000-c000-000000000004');
  begin
    perform public.delete_activity('00000000-0000-4000-c000-000000000004');
    -- Take the deletion back, for the next question.
    raise exception 'deleted' using errcode = 'P0099';
  exception when sqlstate 'P0099' then return coalesce(v_reason, 'deleted');
    when others then return case when sqlerrm = v_reason then left(v_reason, 30) else 'the two do not agree: ' || sqlerrm end;
  end;
end;
$$;
select results_eq(
  $$ select s, i, pg_temp.ask(s::public.import_item_status, i::public.import_status)
     from (values (1, 'READY', 'CHECKING'), (2, 'SKIPPED', 'CHECKING'), (3, 'FAILED', 'CHECKING'), (4, 'HANDED_OVER', 'CHECKING'), (5, 'SKIPPED', 'DONE')) as v (n, s, i) order by n $$,
  $$ values ('READY', 'CHECKING', 'This club comes from an import'), ('SKIPPED', 'CHECKING', 'This club comes from an import'), ('FAILED', 'CHECKING', 'This club comes from an import'),
     ('HANDED_OVER', 'CHECKING', 'deleted'), ('SKIPPED', 'DONE', 'deleted') $$,
  'one that is just being imported is skipped there, unless its teacher has it already or the import is finished');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select lives_ok($$ select public.delete_activity('00000000-0000-4000-c000-000000000004') $$, 'a draft that nobody has seen can be deleted');
select is_empty($$ select 1 from public.activity_profiles where activity_id = '00000000-0000-4000-c000-000000000004' $$, 'with everything in it');
select results_eq(
  $$ select activity_name, activity_id, user_id from public.activity_log where action = 'CLUB_DELETED' $$,
  $$ values ('Drama Club', null::uuid, '10000000-0000-4000-8000-000000000005'::uuid) $$, 'the history remembers its name, and who deleted it');

-- ------------------------------------------------------------------ categories
reset role;
delete from public.activity_categories where school_id = '00000000-0000-4000-a000-000000000001';
insert into public.activity_categories (activity_id, category_id, school_id, is_primary)
select v.activity, c.id, c.school_id, v.main
from (values ('00000000-0000-4000-c000-000000000001'::uuid, 'STEM', true), ('00000000-0000-4000-c000-000000000001', 'BUSINESS', false),
             ('00000000-0000-4000-c000-000000000002', 'STEM', true), ('00000000-0000-4000-c000-000000000003', 'BUSINESS', true),
             ('00000000-0000-4000-c000-000000000003', 'STEM', false)) as v (activity, code, main)
join public.categories c on c.code = v.code and c.school_id = '00000000-0000-4000-a000-000000000001';
create temporary table cat as select code, id from public.categories where school_id = '00000000-0000-4000-a000-000000000001';
create temporary table kind as select code, id from public.activity_types where school_id = '00000000-0000-4000-a000-000000000001';
create temporary table other as select id from public.categories where school_id = '00000000-0000-4000-a000-000000000002' and code = 'STEM';
grant select on cat, kind, other to authenticated;

select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.retire_category((select id from cat where code = 'MEDICAL')) $$, '42501', null, 'a teacher cannot change the categories');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok($$ select public.retire_category((select id from cat where code = 'STEM')) $$, '23514', null, 'a category with clubs needs another one for them');
select throws_ok($$ select public.retire_category((select id from cat where code = 'STEM'), (select id from cat where code = 'STEM')) $$, '23514', null, 'not itself');
select throws_ok($$ select public.retire_category((select id from cat where code = 'STEM'), (select id from other)) $$, '23514', null, 'not one of another school');
reset role;
insert into public.directory_imports (id, school_id, file_name, file_kind, status, reader)
values ('00000000-0000-4000-e000-000000000002', '00000000-0000-4000-a000-000000000001', 'list.pdf', 'PDF', 'CHECKING', 'PRACTICE');
insert into public.directory_import_items (import_id, school_id, position, name, status, answers)
select '00000000-0000-4000-e000-000000000002', '00000000-0000-4000-a000-000000000001', 1, 'Med Club', 'READY', jsonb_build_object(
  'activity_type_id', (select id from kind where code = 'OTHER'), 'primary_category_id', (select id from cat where code = 'BUSINESS'),
  'additional_category_ids', jsonb_build_array((select id from cat where code = 'MEDICAL')));
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok($$ select public.retire_category((select id from cat where code = 'MEDICAL')) $$, '23514',
  'Clubs of an import that isn’t finished use this. Finish the import first.', 'a category that an import needs stays until the import is finished');
select throws_ok($$ select public.retire_activity_type((select id from kind where code = 'OTHER')) $$, '23514',
  'Clubs of an import that isn’t finished use this. Finish the import first.', 'and so does a format');
reset role;
update public.directory_import_items set status = 'PUBLISHED' where import_id = '00000000-0000-4000-e000-000000000002';
select tests.act_as('10000000-0000-4000-8000-000000000005');
select is(public.retire_category((select id from cat where code = 'MEDICAL')), 0, 'an empty category can just go');
select throws_ok($$ select public.retire_category((select id from cat where code = 'STEM'), (select id from cat where code = 'MEDICAL')) $$, '23514', null, 'and not one that is gone');
select is(public.retire_category((select id from cat where code = 'STEM'), (select id from cat where code = 'BUSINESS')), 3, 'the clubs move to the other category');
select results_eq(
  $$ select ac.activity_id, cat.code, ac.is_primary from public.activity_categories ac join cat on cat.id = ac.category_id
     where ac.school_id = '00000000-0000-4000-a000-000000000001' order by 1 $$,
  $$ values ('00000000-0000-4000-c000-000000000001'::uuid, 'BUSINESS', true), ('00000000-0000-4000-c000-000000000002', 'BUSINESS', true),
     ('00000000-0000-4000-c000-000000000003', 'BUSINESS', true) $$,
  'every club has it once, and still has one main category');
select results_eq(
  $$ select code from public.categories where school_id = '00000000-0000-4000-a000-000000000001' and not is_active order by 1 $$,
  $$ values ('MEDICAL'), ('STEM') $$, 'both are kept, but not offered anymore');
select throws_ok(
  $$ select public.set_activity_categories('00000000-0000-4000-c000-000000000001', (select id from cat where code = 'BUSINESS'), array[(select id from cat where code = 'MEDICAL')]) $$,
  '23514', 'This category isn’t used anymore. Refresh the page and choose another one.', 'a form that is still open in another tab cannot use one of them');
select throws_ok(
  $$ select public.create_activity_draft('00000000-0000-4000-a000-000000000001', 'Med Club', (select id from kind where code = 'CLUB'), (select id from cat where code = 'MEDICAL')) $$,
  '23514', 'This category isn’t used anymore. Refresh the page and choose another one.', 'and neither can a new club');
select lives_ok($$ update public.categories set is_active = true where id = (select id from cat where code = 'STEM') $$, 'one can come back');
reset role;
update public.categories set is_active = false where school_id = '00000000-0000-4000-a000-000000000001' and code <> 'BUSINESS';
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok($$ select public.retire_category((select id from cat where code = 'BUSINESS')) $$, '23514', null, 'the last category stays');

-- ------------------------------------------------------------------ formats
reset role;
update public.activities set activity_type_id = (select id from kind where code = 'CLUB') where school_id = '00000000-0000-4000-a000-000000000001';
select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.retire_activity_type((select id from kind where code = 'OTHER')) $$, '42501', null, 'a teacher cannot change the formats');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select is(public.retire_activity_type((select id from kind where code = 'OTHER')), 0, 'an unused format can just go');
select throws_ok(
  $$ update public.activities set activity_type_id = (select id from kind where code = 'OTHER') where id = '00000000-0000-4000-c000-000000000001' $$,
  '23514', 'This format isn’t used anymore. Refresh the page and choose another one.', 'no club can get it anymore');
select throws_ok($$ select public.retire_activity_type((select id from kind where code = 'CLUB')) $$, '23514', null, 'one with clubs needs another one for them');
select throws_ok($$ select public.retire_activity_type((select id from kind where code = 'CLUB'), (select id from kind where code = 'OTHER')) $$, '23514', null, 'that is still there');
select is(
  public.retire_activity_type((select id from kind where code = 'CLUB'), (select id from kind where code = 'ACADEMIC_TEAM')),
  (select count(*)::int from public.activities where school_id = '00000000-0000-4000-a000-000000000001'), 'then its clubs move there');
select is_empty($$ select 1 from public.activities where activity_type_id = (select id from kind where code = 'CLUB') $$, 'all of them');
reset role;
update public.activity_types set is_active = true where school_id = '00000000-0000-4000-a000-000000000001';
update public.activities set activity_type_id = (select id from kind where code = 'OTHER') where school_id = '00000000-0000-4000-a000-000000000001';
update public.activity_types set is_active = code = 'CLUB' where school_id = '00000000-0000-4000-a000-000000000001';
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok($$ select public.retire_activity_type((select id from kind where code = 'CLUB')) $$, '23514', 'A school needs at least one format.', 'the last format stays');
select lives_ok($$ update public.activities set name = 'Key Clubs', activity_type_id = activity_type_id where id = '00000000-0000-4000-c000-000000000003' $$,
  'a club that still has an old format can be changed');

-- ------------------------------------------------------------------ the history
select tests.act_as_server();
delete from public.activity_log;
delete from public.activity_pictures;
update public.activity_profiles set status = 'DRAFT', summary = 'A club.', team_format = 'TEAM', schedule_notes = 'Mondays.' where id = '00000000-0000-4000-d000-000000000001';
select is_empty($$ select 1 from public.activity_log where action = 'CLUB_EDITED' $$, 'maintenance without a person is not an edit');
delete from public.activity_log;

select tests.act_as('10000000-0000-4000-8000-000000000003');
update public.activity_profiles set summary = 'A club for you.' where id = '00000000-0000-4000-d000-000000000001';
update public.activity_profiles set summary = 'A club for you and me.' where id = '00000000-0000-4000-d000-000000000001';
update public.recurring_meetings set location = 'Room 12' where profile_id = '00000000-0000-4000-d000-000000000001';
update public.activities set name = 'Science Olympics' where id = '00000000-0000-4000-c000-000000000001';
select is_empty($$ select 1 from public.activity_log $$, 'a teacher cannot read the history');
reset role;
select results_eq(
  $$ select action::text, activity_name, user_id from public.activity_log $$,
  $$ values ('CLUB_EDITED', 'Science Olympiad', '10000000-0000-4000-8000-000000000003'::uuid) $$,
  'a form that saves by itself makes one entry, not one for every answer');
update public.activity_log set created_at = now() - interval '13 hours';
select tests.act_as('10000000-0000-4000-8000-000000000003');
update public.activity_profiles set summary = 'Another day.' where id = '00000000-0000-4000-d000-000000000001';
reset role;
select is((select count(*)::int from public.activity_log), 2, 'and another one the next day');
delete from public.activity_log;

select tests.act_as('10000000-0000-4000-8000-000000000003');
update public.activity_profiles set status = 'SUBMITTED' where id = '00000000-0000-4000-d000-000000000001';
insert into public.activity_pictures (activity_id, school_id, file_key) values ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', gen_random_uuid());
delete from public.activity_pictures;
select tests.act_as('10000000-0000-4000-8000-000000000005');
update public.activity_profiles set status = 'PUBLISHED' where id = '00000000-0000-4000-d000-000000000001';
select tests.act_as_server();
update public.activity_profiles set last_verified_at = now() - interval '9 days' where id = '00000000-0000-4000-d000-000000000001';
delete from public.activity_log where action = 'CHECKED';
select tests.act_as('10000000-0000-4000-8000-000000000005');
update public.activity_profiles set last_verified_at = now() where id = '00000000-0000-4000-d000-000000000001';
delete from public.activity_staff where activity_id = '00000000-0000-4000-c000-000000000001' and user_id = '10000000-0000-4000-8000-000000000003';
select public.assign_activity_editor('00000000-0000-4000-c000-000000000001', 'pgtap.sponsor@naperville203.org');
select public.assign_activity_editor('00000000-0000-4000-c000-000000000001', 'pgtap.later@naperville203.org');
delete from public.activity_staff_invites where email = 'pgtap.later@naperville203.org';
update public.school_memberships set role = 'ADMIN' where user_id = '10000000-0000-4000-8000-000000000003';
update public.school_memberships set is_active = false where user_id = '10000000-0000-4000-8000-000000000001';
update public.school_memberships set is_active = true where user_id = '10000000-0000-4000-8000-000000000001';
select results_eq(
  $$ select action::text, detail, right(user_id::text, 1), right(about_user_id::text, 1) from public.activity_log order by id $$,
  $$ values ('STATUS', 'SUBMITTED', '3', null), ('PICTURE_ADDED', null, '3', null), ('PICTURE_REMOVED', null, '3', null),
     ('STATUS', 'PUBLISHED', '5', null), ('CHECKED', null, '5', null), ('TEACHER_REMOVED', null, '5', '3'), ('TEACHER_ADDED', null, '5', '3'),
     ('TEACHER_ADDED', 'pgtap.later@naperville203.org', '5', null), ('TEACHER_REMOVED', 'pgtap.later@naperville203.org', '5', null),
     ('ROLE', 'ADMIN', '5', '3'), ('ACCESS_OFF', null, '5', '1'), ('ACCESS_ON', null, '5', '1') $$,
  'the history says who did what, in order');

-- A teacher whose access is turned off isn't one who hasn't signed in yet: an invitation wouldn't help.
reset role;
update public.school_memberships set is_active = false where user_id = '10000000-0000-4000-8000-000000000004';
delete from public.activity_staff where user_id = '10000000-0000-4000-8000-000000000004';
select tests.act_as('10000000-0000-4000-8000-000000000005');
select throws_ok($$ select public.assign_activity_editor('00000000-0000-4000-c000-000000000001', 'pgtap.teacher@naperville203.org') $$, '23514',
  'The access of pgtap.teacher@naperville203.org is turned off. Turn it back on first, on the People page.', 'a teacher without access can''t get a club');
select is_empty($$ select 1 from public.activity_staff_invites where email = 'pgtap.teacher@naperville203.org' $$, 'and doesn''t wait for one either');
-- An address that waited while its owner had no access. Turning the access on is not taking the club away.
reset role;
delete from public.activity_log;
insert into public.activity_staff_invites (activity_id, school_id, email) values ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', 'pgtap.teacher@naperville203.org');
select tests.act_as('10000000-0000-4000-8000-000000000005');
update public.school_memberships set is_active = true where user_id = '10000000-0000-4000-8000-000000000004';
select results_eq($$ select action::text from public.activity_log order by id $$,
  $$ values ('TEACHER_ADDED'), ('TEACHER_ADDED'), ('ACCESS_ON') $$, 'and never lost the club');

select throws_ok($$ insert into public.activity_log (school_id, action) values ('00000000-0000-4000-a000-000000000001', 'STATUS') $$, '42501', null, 'nobody can add to the history');
select throws_ok($$ delete from public.activity_log $$, '42501', null, 'or delete from it');
select tests.act_as('10000000-0000-4000-8000-000000000006');
select is_empty($$ select 1 from public.activity_log $$, 'an administrator of another school cannot read it');
select tests.act_as('10000000-0000-4000-8000-000000000002');
select is_empty($$ select 1 from public.activity_log $$, 'and neither can a student');

-- ------------------------------------------------------------------ deleting the account of someone who left
select tests.act_as('10000000-0000-4000-8000-000000000005');
insert into public.recurring_meetings (school_id, activity_id, profile_id, weekdays, start_time)
values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001', '{1}', '15:30');
-- Two teachers that this administrator added: one has no access anymore, and one had an address the school has given up since.
select public.assign_activity_editor('00000000-0000-4000-c000-000000000001', 'pgtap.later@naperville203.org');
select tests.act_as_server();
update public.school_memberships set is_active = false where user_id = '10000000-0000-4000-8000-000000000004';
update public.schools set staff_email_domains = '{other.test}' where id = '00000000-0000-4000-a000-000000000001';
create temporary table dates as select updated_at - interval '9 days' as before from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001';
alter table public.activity_profiles disable trigger touch;
update public.activity_profiles set updated_at = (select before from dates), created_by = null where id = '00000000-0000-4000-d000-000000000001';
alter table public.activity_profiles enable trigger touch;
select lives_ok(
  $$ delete from auth.users where id in ('10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000005') $$,
  'the account of someone who left can be deleted');
select results_eq(
  $$ select 'has it', created_by from public.activity_staff where activity_id = '00000000-0000-4000-c000-000000000001' and user_id = '10000000-0000-4000-8000-000000000004'
     union all select 'waits', created_by from public.activity_staff_invites where activity_id = '00000000-0000-4000-c000-000000000001' and email = 'pgtap.later@naperville203.org' order by 1 $$,
  $$ values ('has it', null::uuid), ('waits', null) $$, 'also when a teacher they added has no access anymore');
select is_empty(
  $$ select 1 from public.recurring_meetings where created_by::text like '10000000-%' union all select 1 from public.directory_imports where created_by::text like '10000000-%' $$,
  'what they added stays, without their name');
select isnt_empty($$ select 1 from public.activity_log where user_id is null and action = 'ACCESS_ON' $$, 'so does the history');
select is((select updated_at from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001'), (select before from dates),
  'and the page of the club does not look newer than it is');

-- ------------------------------------------------------------------ setting up a new school (docs/guides/going-online.md)
-- A new project on supabase.com doesn't give the server key this right by itself.
grant insert on public.schools to service_role;
set local role service_role;
select lives_ok(
  $$ insert into public.schools (slug, name, timezone, staff_email_domains) values ('new-school', 'New School', 'America/Chicago', '{new-school.test}') $$,
  'the server key can add a school');
select throws_ok(
  $$ insert into public.schools (slug, name, timezone, staff_email_domains) values ('new-school-2', 'New School 2', 'America/Chicago', '{@new-school.test}') $$,
  '23514', null, 'but not with a broken email domain');
select throws_ok(
  $$ insert into public.schools (slug, name, timezone) values ('new-school-3', 'New School 3', 'Chicago') $$,
  '23514', null, 'or a time zone that does not exist');
reset role;

select * from finish();
rollback;
