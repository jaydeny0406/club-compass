-- "I'm interested": who can send details, who can see them, and what is left after taking them back.
-- Uses Science Olympiad (…0001, maintained by the sponsor) and Science Bowl (…0002).
begin;
select plan(37);
select tests.setup();
-- Entries from trying out the site. They are back when this test ends.
delete from public.activity_interests;

-- ------------------------------------------------------------------ a student sends their details
select tests.act_as('10000000-0000-4000-8000-000000000001');
select lives_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000001', ' Student One ', 10, true, ' 123456 ') $$,
  'a student can say they are interested in a published activity');
select results_eq(
  $$ select student_name, student_email, grade::int, is_new, student_number, added_at is null, withdrawn_at is null from public.activity_interests $$,
  $$ values ('Student One', 'pgtap.student1@stu.naperville203.org', 10, true, '123456', true, true) $$,
  'the details are kept, with the email of the account');
select results_eq(
  $$ select y.is_current from public.activity_interests i join public.academic_years y on y.id = i.academic_year_id $$,
  $$ values (true) $$, 'the entry belongs to the current school year');
select lives_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000001', 'Student One', 11, false, '654321') $$,
  'details can be corrected');
select results_eq($$ select grade::int, is_new, student_number from public.activity_interests $$, $$ values (11, false, '654321') $$,
  'a correction changes the same entry');

-- ------------------------------------------------------------------ answers that aren't valid
select throws_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000002', 'Student One', 8, true, '123456') $$, '23514', null, 'grade 8 is refused');
select throws_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000002', 'Student One', null, true, '123456') $$, '23514', null, 'the grade is required');
select throws_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000002', 'Student One', 9, null, '123456') $$, '23514', null, 'new or returning is required');
select throws_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000002', 'Student One', 9, true, '') $$, '23514', null, 'the student ID number is required');
select throws_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000002', '  ', 9, true, '123456') $$, '23514', null, 'the name is required');

-- ------------------------------------------------------------------ activities that aren't available
select throws_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000004', 'Student One', 9, true, '123456') $$, '42501', null, 'a draft takes no sign-ups');
select throws_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000101', 'Student One', 9, true, '123456') $$, '42501', null, 'another school''s activity takes no sign-ups');
select throws_ok($$ select public.send_interest(gen_random_uuid(), 'Student One', 9, true, '123456') $$, '42501', null, 'an unknown activity takes no sign-ups');

-- ------------------------------------------------------------------ no way around the functions
select throws_ok(
  $$ insert into public.activity_interests (school_id, activity_id, academic_year_id, user_id, student_name, student_email, grade, is_new, student_number)
     select school_id, '00000000-0000-4000-c000-000000000002', academic_year_id, user_id, student_name, 'someone.else@naperville203.org', grade, is_new, student_number
     from public.activity_interests $$,
  '42501', null, 'a student cannot add an entry directly');
select throws_ok($$ update public.activity_interests set student_email = 'someone.else@naperville203.org' $$, '42501', null, 'a student cannot change the email');
select throws_ok($$ delete from public.activity_interests $$, '42501', null, 'a student cannot delete the entry');
update public.activity_interests set added_at = now();
select results_eq($$ select added_at is null from public.activity_interests $$, $$ values (true) $$, 'a student cannot mark themselves as added');

-- ------------------------------------------------------------------ who else can see it
select tests.act_as('10000000-0000-4000-8000-000000000002');
select is_empty($$ select 1 from public.activity_interests $$, 'other students see nothing');
select tests.act_as('10000000-0000-4000-8000-000000000004');
select is_empty($$ select 1 from public.activity_interests $$, 'teachers of other clubs see nothing');
select tests.act_as('10000000-0000-4000-8000-000000000006');
select is_empty($$ select 1 from public.activity_interests $$, 'another school''s administrators see nothing');
select tests.act_as_anon();
select throws_ok($$ select 1 from public.activity_interests $$, '42501', null, 'nobody sees anything without signing in');
select tests.act_as('10000000-0000-4000-8000-000000000005');
select results_eq($$ select student_name from public.activity_interests $$, $$ values ('Student One') $$, 'the school''s administrators see the entry');
select tests.act_as('10000000-0000-4000-8000-000000000003');
select results_eq($$ select student_name, student_number from public.activity_interests $$, $$ values ('Student One', '654321') $$, 'the club''s teacher sees the entry');

-- ------------------------------------------------------------------ what teachers can and can't do
select throws_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000001', 'Teacher', 9, true, '123456') $$, '42501', null, 'teachers cannot send the form');
select throws_ok($$ update public.activity_interests set student_name = 'Someone Else' $$, '42501', null, 'teachers cannot change a student''s details');
select throws_ok($$ delete from public.activity_interests $$, '42501', null, 'teachers cannot delete an entry');
update public.activity_interests set added_at = now();
select results_eq($$ select added_at is not null from public.activity_interests $$, $$ values (true) $$, 'the club''s teacher can mark a student as added');
select tests.act_as('10000000-0000-4000-8000-000000000004');
update public.activity_interests set added_at = null;
select tests.act_as('10000000-0000-4000-8000-000000000001');
select results_eq($$ select added_at is not null from public.activity_interests $$, $$ values (true) $$, 'a teacher of another club cannot');

-- ------------------------------------------------------------------ correcting, taking back, coming back
select public.send_interest('00000000-0000-4000-c000-000000000001', 'Student One', 12, false, '654321');
select results_eq($$ select grade::int, added_at is not null from public.activity_interests $$, $$ values (12, true) $$, 'a correction keeps the student marked as added');

select tests.act_as('10000000-0000-4000-8000-000000000002');
select public.withdraw_interest('00000000-0000-4000-c000-000000000001');
select tests.act_as('10000000-0000-4000-8000-000000000001');
select results_eq($$ select withdrawn_at is null from public.activity_interests $$, $$ values (true) $$, 'another student cannot take it back');

select public.withdraw_interest('00000000-0000-4000-c000-000000000001');
select tests.act_as('10000000-0000-4000-8000-000000000003');
select results_eq(
  $$ select student_name, student_email, withdrawn_at is not null, num_nonnulls(grade, is_new, student_number) from public.activity_interests $$,
  $$ values ('Student One', 'pgtap.student1@stu.naperville203.org', true, 0) $$,
  'after taking it back, the teacher only sees the name, email and date');
select tests.act_as('10000000-0000-4000-8000-000000000001');
select public.send_interest('00000000-0000-4000-c000-000000000001', 'Student One', 12, false, '654321');
select results_eq(
  $$ select withdrawn_at is null, added_at is null, student_number from public.activity_interests $$,
  $$ values (true, true, '654321') $$, 'a student who comes back has to be added again');

-- ------------------------------------------------------------------ people who left
select tests.act_as('10000000-0000-4000-8000-000000000005');
update public.school_memberships set is_active = false where user_id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003');
select tests.act_as('10000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000002', 'Student One', 9, true, '123456') $$, '42501', null, 'a student who left the school cannot send the form');
select is_empty($$ select 1 from public.activity_interests $$, 'and no longer sees the entry here');
select tests.act_as('10000000-0000-4000-8000-000000000003');
select is_empty($$ select 1 from public.activity_interests $$, 'a teacher who left the school no longer sees the list');

-- ------------------------------------------------------------------ nothing stays behind
select set_config('role', 'postgres', true);
delete from auth.users where id = '10000000-0000-4000-8000-000000000001';
select is_empty($$ select 1 from public.activity_interests where student_name = 'Student One' $$, 'deleting a student''s account deletes their entries');
select tests.act_as_anon();
select throws_ok($$ select public.send_interest('00000000-0000-4000-c000-000000000001', 'Nobody', 9, true, '123456') $$, '42501', null, 'the form needs a sign-in');

select * from finish();
rollback;
