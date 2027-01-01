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

-- When the schools are open, from Monday to Friday. Naperville North starts later on Wednesdays.
insert into public.school_hours (school_id, weekday, start_time, end_time)
select s.id::uuid, d.weekday, (case d.weekday when 3 then s.wednesday else s.starts end)::time, s.ends::time
from (values
  ('00000000-0000-4000-a000-000000000001', '07:45', '09:00', '15:10'),
  ('00000000-0000-4000-a000-000000000002', '08:20', '08:20', '15:05')
) as s(id, starts, wednesday, ends)
cross join generate_series(1, 5) as d(weekday);

-- Activity identity rows. Formats are looked up by code so seed data stays school-agnostic.
insert into public.activities (id, school_id, slug, name, activity_type_id, tags)
select v.id::uuid, v.school_id::uuid, v.slug, v.name, t.id, v.tags
from (values
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', 'science-olympiad', 'Science Olympiad', 'COMPETITION_TEAM', array['science', 'engineering', 'competition']),
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000001', 'science-bowl', 'Science Bowl', 'ACADEMIC_TEAM', array['science', 'trivia', 'buzzer']),
  ('00000000-0000-4000-c000-000000000003', '00000000-0000-4000-a000-000000000001', 'key-club', 'Key Club', 'SERVICE_ORGANIZATION', array['volunteering', 'community']),
  ('00000000-0000-4000-c000-000000000004', '00000000-0000-4000-a000-000000000001', 'drama-club', 'Drama Club', 'PERFORMING_ARTS', array['theater', 'acting', 'stage crew']),
  ('00000000-0000-4000-c000-000000000005', '00000000-0000-4000-a000-000000000001', 'north-star-newspaper', 'The North Star Newspaper', 'PUBLICATION_MEDIA', array['journalism', 'writing', 'photography']),
  ('00000000-0000-4000-c000-000000000101', '00000000-0000-4000-a000-000000000002', 'robotics', 'Riverbend Robotics', 'COMPETITION_TEAM', array['robots', 'engineering'])
) as v(id, school_id, slug, name, type_code, tags)
join public.activity_types t on t.school_id = v.school_id::uuid and t.code = v.type_code;

-- Categories (primary first).
insert into public.activity_categories (activity_id, category_id, school_id, is_primary)
select v.activity_id::uuid, c.id, c.school_id, v.is_primary
from (values
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', 'STEM', true),
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000001', 'STEM', true),
  ('00000000-0000-4000-c000-000000000003', '00000000-0000-4000-a000-000000000001', 'SERVICE_LEADERSHIP', true),
  ('00000000-0000-4000-c000-000000000004', '00000000-0000-4000-a000-000000000001', 'ARTS', true),
  ('00000000-0000-4000-c000-000000000005', '00000000-0000-4000-a000-000000000001', 'HUMANITIES', true),
  ('00000000-0000-4000-c000-000000000005', '00000000-0000-4000-a000-000000000001', 'ARTS', false),
  ('00000000-0000-4000-c000-000000000101', '00000000-0000-4000-a000-000000000002', 'STEM', true)
) as v(activity_id, school_id, code, is_primary)
join public.categories c on c.school_id = v.school_id::uuid and c.code = v.code;

-- Current-year profiles in different lifecycle states.
insert into public.activity_profiles (
  id, school_id, activity_id, academic_year_id, status,
  summary, typical_session, natures, team_format,
  service_hours, join_type, approx_participants, signup_url, major_events_per_year, seasons,
  sponsors, student_leaders,
  join_any_time, join_window_end, join_window_note,
  published_at, last_verified_at, submitted_at)
values
  ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001',
   '00000000-0000-4000-b000-000000000001', 'PUBLISHED',
   'A team science competition: build devices and test your knowledge across 23 events. Members pick 3-4 events in biology, chemistry, physics, earth science or engineering and prepare with a partner.',
   'Quick announcements, then event partners split up to study, build, or take practice tests.',
   '{COMPETITIVE,ACADEMIC}', 'BOTH',
   'NO', 'TRYOUT', 45, null, 8, '{FALL,WINTER,SPRING}',
   '[{"name": "Ms. Patel", "title": "Head sponsor", "email": "sponsor@naperville203.org"}]',
   '[{"name": "Priya S.", "title": "Captain"}, {"name": "Marcus L.", "title": "Captain"}]',
   'NO', '2026-09-18', 'Interest meeting in late August; placement test in mid-September.',
   now() - interval '60 days', now() - interval '10 days', now() - interval '70 days'),
  ('00000000-0000-4000-d000-000000000002', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000002',
   '00000000-0000-4000-b000-000000000001', 'PUBLISHED',
   'Fast-paced buzzer quiz on science and math against other schools. Teams of four answer toss-up and bonus questions, Jeopardy-style.',
   'Two practice rounds on the buzzer system, then a review of missed questions.',
   '{ACADEMIC,COMPETITIVE}', 'TEAM',
   'NO', 'OPEN', 16, null, 3, '{WINTER}',
   '[{"name": "Ms. Patel", "title": "Coach", "email": "sponsor@naperville203.org"}]', '[]',
   'YES', null, null,
   now() - interval '30 days', now() - interval '30 days', now() - interval '35 days'),
  ('00000000-0000-4000-d000-000000000003', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000003',
   '00000000-0000-4000-b000-000000000001', 'SUBMITTED',
   'Student-led service club that volunteers in Naperville. Part of Kiwanis International: members plan and attend food drives, tutoring and community events.',
   'Project sign-ups and a short service talk.',
   '{SERVICE}', 'TEAM',
   'YES', 'OPEN', 120, null, 20, '{YEAR_ROUND}',
   '[{"name": "Mr. Lee", "title": "Sponsor", "email": "teacher@naperville203.org"}]', '[]',
   'YES', null, null,
   null, now() - interval '3 days', now() - interval '3 days'),
  ('00000000-0000-4000-d000-000000000004', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000004',
   '00000000-0000-4000-b000-000000000001', 'DRAFT',
   null, null, '{CREATIVE}', 'TEAM',
   null, 'AUDITION', null, null, null, '{FALL,SPRING}',
   '[{"name": "Mr. Rivera", "title": "Director"}]', '[]',
   'NO', null, null,
   null, null, null),
  ('00000000-0000-4000-d000-000000000005', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000005',
   '00000000-0000-4000-b000-000000000001', 'SETUP',
   null, null, '{}', null,
   null, null, null, null, null, '{}',
   '[]', '[]',
   null, null, null,
   null, null, null),
  ('00000000-0000-4000-d000-000000000101', '00000000-0000-4000-a000-000000000002', '00000000-0000-4000-c000-000000000101',
   '00000000-0000-4000-b000-000000000003', 'PUBLISHED',
   'Design, build, and program competition robots for FIRST Tech Challenge.', 'Build sessions in the shop.',
   '{COMPETITIVE,CREATIVE}', 'TEAM',
   null, 'APPLICATION', 25, null, 6, '{FALL,WINTER}',
   '[{"name": "Riverbend Coach", "title": null, "email": "coach@riverbend-hs.test"}]', '[]',
   'NO', '2026-09-30', null,
   now() - interval '20 days', now() - interval '20 days', now() - interval '25 days');

insert into public.recurring_meetings (school_id, activity_id, profile_id, title, recurrence_type, weekdays, start_time, end_time,
  start_date, end_date, season, location, attendance_requirement, schedule_precision, notes, sort_order)
values
  -- Science Olympiad: regular season plus extra build sessions before state.
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001',
   'Team practice', 'WEEKLY', '{2}', '15:30', '17:00', '2026-09-08', '2027-04-24', null, 'Room 214', 'REQUIRED', 'EXACT', null, 1),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001',
   'Build sessions', 'WEEKLY', '{4}', '15:30', '17:30', '2027-01-07', '2027-04-22', 'WINTER', 'Engineering lab', 'OPTIONAL', 'APPROXIMATE',
   'Extra build time for device events before invitationals.', 2),
  -- Science Bowl
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000002', '00000000-0000-4000-d000-000000000002',
   'Practice', 'WEEKLY', '{4}', '15:30', '16:30', '2026-11-05', '2027-02-25', 'WINTER', 'Room 214', 'OPTIONAL', 'EXACT', null, 1),
  -- Key Club: first Monday monthly is irregular, so "varies".
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000003', '00000000-0000-4000-d000-000000000003',
   'General meeting', 'VARIES', '{}', null, null, null, null, null, 'Cafeteria', 'REQUIRED', 'APPROXIMATE',
   'First Monday of each month at 3:30 PM; service projects are scheduled separately.', 1),
  -- Riverbend Robotics
  ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-c000-000000000101', '00000000-0000-4000-d000-000000000101',
   'Build', 'WEEKLY', '{1,3,5}', '15:15', '17:45', '2026-09-08', '2027-02-26', null, 'Room B12', 'REQUIRED', 'EXACT', null, 1);

insert into public.activity_events (school_id, activity_id, profile_id, title, event_type, starts_at, ends_at, all_day,
  location, attendance_requirement, event_status, description, travel_note)
values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001',
   'Placement test', 'TRYOUT', '2026-09-15 15:30-05', '2026-09-15 17:00-05', false, 'Room 214', 'REQUIRED', 'CONFIRMED',
   'Short multiple-choice test to help place new members into events.', null),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001',
   'Regional tournament', 'TOURNAMENT', '2027-02-20 07:00-06', '2027-02-20 17:00-06', false, 'Naperville Central HS', 'REQUIRED', 'CONFIRMED',
   null, 'Team bus leaves NNHS at 6:30 AM.'),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-d000-000000000001',
   'State tournament', 'TOURNAMENT', '2027-04-24 00:00-05', null, true, 'University of Illinois', 'REQUIRED', 'TENTATIVE',
   'Only if we qualify at regionals.', 'Overnight trip.'),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000002', '00000000-0000-4000-d000-000000000002',
   'Regional Science Bowl', 'COMPETITION', '2027-02-06 08:00-06', '2027-02-06 15:00-06', false, 'Argonne National Laboratory', 'OPTIONAL', 'CONFIRMED',
   null, 'Parents drive.');
