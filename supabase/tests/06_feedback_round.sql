-- Product feedback 2026-11-30: new categories and formats, 200-word summaries, and sponsors /
-- student leaders stored as lists of people.
begin;
select plan(17);
select tests.setup();

-- ---------------------------------------------------------------- taxonomy
select results_eq(
  $$ select code from public.categories where school_id = '00000000-0000-4000-a000-000000000001' order by sort_order $$,
  $$ values ('STEM'::text), ('ARTS'), ('HUMANITIES'), ('BUSINESS'), ('LANGUAGE_CULTURE'), ('RECREATION'), ('MEDICAL'),
            ('SERVICE_LEADERSHIP'), ('MISCELLANEOUS') $$,
  'schools have the nine agreed categories, in order');
select is_empty(
  $$ select 1 from public.categories where code in ('ATHLETICS', 'ACADEMIC_COMPETITION') or name ilike '%sport%' $$,
  'there are no sports categories');
select results_eq(
  $$ select name from public.activity_types where school_id = '00000000-0000-4000-a000-000000000001' order by sort_order $$,
  $$ values ('Club'::text), ('Academic Team'), ('Competition Team'), ('Performing Arts'), ('Publication / Media'),
            ('Service Organization'), ('Student Government'), ('Recreation'), ('Other') $$,
  'schools have the agreed activity formats, in order');

insert into public.schools (id, slug, name, timezone) values
  ('00000000-0000-4000-a000-0000000000ff', 'new-school', 'New School', 'America/Chicago');
select results_eq(
  $$ select count(*)::int from public.categories where school_id = '00000000-0000-4000-a000-0000000000ff' $$,
  $$ values (9) $$, 'a new school starts with the nine categories');
select is_empty(
  $$ select 1 from public.activity_types where school_id = '00000000-0000-4000-a000-0000000000ff' and code in ('SPORT', 'HONOR_SOCIETY') $$,
  'a new school has no Sport or Honor Society format');

-- ---------------------------------------------------------------- summary: up to 200 words
select tests.act_as('10000000-0000-4000-8000-000000000003');
select lives_ok(
  $$ update public.activity_profiles set summary = (select string_agg('word', ' ') from generate_series(1, 200))
     where id = '00000000-0000-4000-d000-000000000001' $$,
  'a 200-word summary is allowed');
select throws_ok(
  $$ update public.activity_profiles set summary = (select string_agg('word', ' ') from generate_series(1, 201))
     where id = '00000000-0000-4000-d000-000000000001' $$,
  '23514', null, 'a 201-word summary is rejected');
select lives_ok(
  $$ update public.activity_profiles set summary = E'  Two paragraphs.\n\nStill short.  ' where id = '00000000-0000-4000-d000-000000000001' $$,
  'line breaks and surrounding spaces are fine');

-- ---------------------------------------------------------------- sponsors and student leaders
select lives_ok(
  $$ update public.activity_profiles
     set sponsors = '[{"name": "Ms. Patel", "title": "Head sponsor"}, {"name": "Mr. Lee", "title": null}, {"name": "Coach K"}]',
         student_leaders = '[{"name": "Priya S.", "title": "President"}]'
     where id = '00000000-0000-4000-d000-000000000001' $$,
  'assigned staff can save lists of people');
select throws_ok(
  $$ update public.activity_profiles set sponsors = '[{"title": "Sponsor"}]' where id = '00000000-0000-4000-d000-000000000001' $$,
  '23514', null, 'every person needs a name');
select throws_ok(
  $$ update public.activity_profiles set sponsors = '[{"name": "   "}]' where id = '00000000-0000-4000-d000-000000000001' $$,
  '23514', null, 'a blank name is rejected');
select throws_ok(
  $$ update public.activity_profiles set student_leaders = '[{"name": "Sam", "phone": "555-0100"}]' where id = '00000000-0000-4000-d000-000000000001' $$,
  '23514', null, 'extra details such as phone numbers are rejected');
select throws_ok(
  $$ update public.activity_profiles set sponsors = '"Ms. Patel"' where id = '00000000-0000-4000-d000-000000000001' $$,
  '23514', null, 'a list is required, not plain text');
select throws_ok(
  $$ update public.activity_profiles
     set sponsors = (select jsonb_agg(jsonb_build_object('name', 'Person ' || n)) from generate_series(1, 11) n)
     where id = '00000000-0000-4000-d000-000000000001' $$,
  '23514', null, 'at most 10 teachers, coaches or sponsors');
select throws_ok(
  $$ update public.activity_profiles set service_hours = 'VARIES' where id = '00000000-0000-4000-d000-000000000001' $$,
  '23514', null, 'service hours are yes or no');
reset role;
select is(
  (select sponsors -> 0 ->> 'name' from public.activity_profiles where id = '00000000-0000-4000-d000-000000000001'),
  'Ms. Patel', 'the saved list keeps its order');

select tests.act_as('10000000-0000-4000-8000-000000000003');
select throws_ok(
  $$ select public.create_activity_draft('00000000-0000-4000-a000-000000000001', 'Chess', null, null, 'short name') $$,
  '42883', null, 'the create RPC no longer takes a short name');

select * from finish();
rollback;
