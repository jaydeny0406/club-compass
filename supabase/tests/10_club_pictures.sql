-- Club pictures: whoever can see a club can see its picture, and whoever can edit it can change it.
-- Uses Science Olympiad (…0001, published, the sponsor's) and Drama Club (…0004, a draft nobody runs).
begin;
select plan(33);
select tests.setup();
-- Pictures that are already on this site aren't part of the test. Everything comes back at the end.
set local storage.allow_delete_query = 'true';
delete from public.activity_pictures;
delete from storage.objects where bucket_id = 'club-pictures';

create temporary table names as select
  '00000000-0000-4000-c000-000000000001/aaaaaaaa-0000-4000-8000-000000000001-large.jpg' as published,
  '00000000-0000-4000-c000-000000000004/aaaaaaaa-0000-4000-8000-000000000004-large.jpg' as draft;
grant select on names to authenticated, anon;

select results_eq(
  $$ select public, allowed_mime_types, file_size_limit <= 2 * 1024 * 1024 from storage.buckets where id = 'club-pictures' $$,
  $$ values (false, array['image/jpeg'], true) $$, 'the files are private, small, and only JPEGs');

-- ------------------------------------------------------------------ a teacher adds the picture of their club
select tests.act_as('10000000-0000-4000-8000-000000000003');
select lives_ok(
  $$ insert into public.activity_pictures (activity_id, school_id, file_key)
     values ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001') $$,
  'a teacher can add a picture of their own club');
select results_eq(
  $$ select confirmed_by, confirmed_at = now() from public.activity_pictures $$,
  $$ values ('10000000-0000-4000-8000-000000000003'::uuid, true) $$, 'who confirmed it, and when, is kept');
select throws_ok(
  $$ insert into public.activity_pictures (activity_id, school_id, file_key, confirmed_by)
     values ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000001', gen_random_uuid(), '10000000-0000-4000-8000-000000000005') $$,
  '42501', null, 'nobody can say that someone else confirmed it');
select throws_ok(
  $$ insert into public.activity_pictures (activity_id, school_id, file_key)
     values ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000001', gen_random_uuid()) $$,
  '42501', null, 'a teacher cannot add a picture to a club they do not run');
select throws_ok(
  $$ update public.activity_pictures set activity_id = '00000000-0000-4000-c000-000000000002' $$,
  '42501', null, 'a picture cannot move to another club');
select lives_ok($$ insert into storage.objects (bucket_id, name) select 'club-pictures', published from names $$, 'a teacher can upload the files of their own club');
select throws_ok($$ insert into storage.objects (bucket_id, name) select 'club-pictures', draft from names $$, '42501', null, 'but not those of another club');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('club-pictures', '00000000-0000-4000-c000-000000000001/notes.html') $$,
  '42501', null, 'and nothing with another kind of name');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('club-pictures', '../00000000-0000-4000-c000-000000000001/aaaaaaaa-0000-4000-8000-000000000001-large.jpg') $$,
  '42501', null, 'or in another folder');

-- ------------------------------------------------------------------ an administrator adds one to a draft
select tests.act_as('10000000-0000-4000-8000-000000000005');
select lives_ok(
  $$ insert into public.activity_pictures (activity_id, school_id, file_key)
     values ('00000000-0000-4000-c000-000000000004', '00000000-0000-4000-a000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000004') $$,
  'an administrator can add a picture to any club of the school');
select lives_ok($$ insert into storage.objects (bucket_id, name) select 'club-pictures', draft from names $$, 'with its files');
select throws_ok(
  $$ insert into public.activity_pictures (activity_id, school_id, file_key)
     values ('00000000-0000-4000-c000-000000000101', '00000000-0000-4000-a000-000000000002', gen_random_uuid()) $$,
  '42501', null, 'but not to a club of another school');

-- ------------------------------------------------------------------ who sees them
select tests.act_as('10000000-0000-4000-8000-000000000001');
select results_eq($$ select activity_id from public.activity_pictures $$, $$ values ('00000000-0000-4000-c000-000000000001'::uuid) $$,
  'students see the picture of a published club, and not that of a draft');
select results_eq($$ select name from storage.objects where bucket_id = 'club-pictures' $$, $$ select published from names $$, 'and the same for the files');
select tests.act_as('10000000-0000-4000-8000-000000000004');
select results_eq($$ select name from storage.objects where bucket_id = 'club-pictures' $$, $$ select published from names $$,
  'a teacher does not see the files of a draft that is not theirs');
select tests.act_as('10000000-0000-4000-8000-000000000006');
select is_empty($$ select 1 from public.activity_pictures $$, 'another school sees no pictures');
select is_empty($$ select 1 from storage.objects where bucket_id = 'club-pictures' $$, 'and no files');
select tests.act_as_anon();
select throws_ok($$ select 1 from public.activity_pictures $$, '42501', null, 'nobody sees pictures without signing in');
select is_empty($$ select 1 from storage.objects where bucket_id = 'club-pictures' $$, 'or files');

-- ------------------------------------------------------------------ students and other teachers change nothing
select tests.act_as('10000000-0000-4000-8000-000000000001');
select throws_ok(
  $$ insert into public.activity_pictures (activity_id, school_id, file_key)
     values ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000001', gen_random_uuid()) $$,
  '42501', null, 'a student cannot add a picture');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('club-pictures', '00000000-0000-4000-c000-000000000001/bbbbbbbb-0000-4000-8000-000000000001-large.jpg') $$,
  '42501', null, 'or a file');
delete from public.activity_pictures;
update public.activity_pictures set file_key = gen_random_uuid();
delete from storage.objects where bucket_id = 'club-pictures';
update storage.objects set name = '00000000-0000-4000-c000-000000000001/bbbbbbbb-0000-4000-8000-000000000001-large.jpg' where bucket_id = 'club-pictures';
select tests.act_as('10000000-0000-4000-8000-000000000004');
delete from public.activity_pictures;
delete from storage.objects where bucket_id = 'club-pictures';
reset role;
select results_eq($$ select file_key from public.activity_pictures order by 1 $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000001'::uuid), ('aaaaaaaa-0000-4000-8000-000000000004'::uuid) $$, 'both pictures are still the same');
select results_eq($$ select name from storage.objects where bucket_id = 'club-pictures' order by 1 $$, $$ select published from names union all select draft from names $$, 'and both files');

-- ------------------------------------------------------------------ changing and removing
select tests.act_as('10000000-0000-4000-8000-000000000005');
select lives_ok(
  $$ insert into public.activity_pictures (activity_id, school_id, file_key)
     values ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002')
     on conflict (activity_id) do update set activity_id = excluded.activity_id, school_id = excluded.school_id, file_key = excluded.file_key $$,
  'a new picture takes the place of the old one');
select results_eq(
  $$ select file_key, confirmed_by from public.activity_pictures where activity_id = '00000000-0000-4000-c000-000000000001' $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000005'::uuid) $$, 'and is confirmed again, by the one who added it');
select tests.act_as('10000000-0000-4000-8000-000000000003');
delete from public.activity_pictures;
delete from storage.objects where bucket_id = 'club-pictures';
reset role;
select results_eq($$ select activity_id from public.activity_pictures $$, $$ values ('00000000-0000-4000-c000-000000000004'::uuid) $$,
  'a teacher can remove the picture of their own club, and no other');
select results_eq($$ select name from storage.objects where bucket_id = 'club-pictures' $$, $$ select draft from names $$, 'with its files');

-- ------------------------------------------------------------------ names of files
select is(private.picture_activity('00000000-0000-4000-c000-000000000001/aaaaaaaa-0000-4000-8000-000000000001-small.jpg'),
  '00000000-0000-4000-c000-000000000001'::uuid, 'a file belongs to the club in its name');
select is(private.picture_activity(name), null, name || ' belongs to no club')
from (values ('picture.jpg'), ('00000000-0000-4000-c000-000000000001/large.jpg'),
  (E'00000000-0000-4000-c000-000000000001/aaaaaaaa-0000-4000-8000-000000000001-small.jpg\n')) as t (name);

-- ------------------------------------------------------------------ deleting the club
delete from public.activities where id = '00000000-0000-4000-c000-000000000004';
select is_empty($$ select 1 from public.activity_pictures $$, 'a picture goes with its club');

select * from finish();
rollback;
