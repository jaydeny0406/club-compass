-- Local demo data only. Never run against production.
-- Test accounts and staff assignments are created by `npm run db:seed-users`.

insert into public.schools (id, slug, name, timezone, student_email_domains, staff_email_domains)
values
  ('00000000-0000-4000-a000-000000000001', 'nnhs', 'Naperville North High School', 'America/Chicago',
   array['stu.naperville203.org'], array['naperville203.org']),
  ('00000000-0000-4000-a000-000000000002', 'riverbend', 'Riverbend High School (demo)', 'America/Denver',
   array['stu.riverbend-hs.test'], array['riverbend-hs.test']);

insert into public.academic_years (id, school_id, label, start_date, end_date, is_current) values
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000001', '2026-2027', '2026-08-12', '2027-05-28', true),
  ('00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000001', '2027-2028', '2027-08-11', '2028-05-26', false),
  ('00000000-0000-4000-b000-000000000003', '00000000-0000-4000-a000-000000000002', '2026-2027', '2026-08-17', '2027-05-21', true);

-- Activity identity rows. Types are looked up by code so seed data stays school-agnostic.
insert into public.activities (id, school_id, slug, name, short_name, activity_type_id, tags)
select v.id::uuid, v.school_id::uuid, v.slug, v.name, v.short_name, t.id, v.tags
from (values
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', 'science-olympiad', 'Science Olympiad', 'SciOly', 'COMPETITION_TEAM', array['science', 'engineering', 'competition']),
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000001', 'science-bowl', 'Science Bowl', null, 'ACADEMIC_TEAM', array['science', 'trivia', 'buzzer']),
  ('00000000-0000-4000-c000-000000000003', '00000000-0000-4000-a000-000000000001', 'key-club', 'Key Club', null, 'SERVICE_ORGANIZATION', array['volunteering', 'community']),
  ('00000000-0000-4000-c000-000000000004', '00000000-0000-4000-a000-000000000001', 'boys-track-and-field', 'Boys Track & Field', 'Track', 'SPORT', array['running', 'throwing', 'jumping']),
  ('00000000-0000-4000-c000-000000000005', '00000000-0000-4000-a000-000000000001', 'north-star-newspaper', 'The North Star Newspaper', 'North Star', 'PUBLICATION_MEDIA', array['journalism', 'writing', 'photography']),
  ('00000000-0000-4000-c000-000000000101', '00000000-0000-4000-a000-000000000002', 'robotics', 'Riverbend Robotics', null, 'COMPETITION_TEAM', array['robots', 'engineering'])
) as v(id, school_id, slug, name, short_name, type_code, tags)
join public.activity_types t on t.school_id = v.school_id::uuid and t.code = v.type_code;
