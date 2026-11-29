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

-- Categories (primary first).
insert into public.activity_categories (activity_id, category_id, school_id, is_primary)
select v.activity_id::uuid, c.id, c.school_id, v.is_primary
from (values
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', 'STEM', true),
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', 'ACADEMIC_COMPETITION', false),
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000001', 'STEM', true),
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000001', 'ACADEMIC_COMPETITION', false),
  ('00000000-0000-4000-c000-000000000003', '00000000-0000-4000-a000-000000000001', 'SERVICE', true),
  ('00000000-0000-4000-c000-000000000003', '00000000-0000-4000-a000-000000000001', 'CIVICS', false),
  ('00000000-0000-4000-c000-000000000004', '00000000-0000-4000-a000-000000000001', 'ATHLETICS', true),
  ('00000000-0000-4000-c000-000000000005', '00000000-0000-4000-a000-000000000001', 'WRITING_MEDIA', true),
  ('00000000-0000-4000-c000-000000000101', '00000000-0000-4000-a000-000000000002', 'STEM', true)
) as v(activity_id, school_id, code, is_primary)
join public.categories c on c.school_id = v.school_id::uuid and c.code = v.code;

-- Current-year profiles in different lifecycle states.
insert into public.activity_profiles (
  id, school_id, activity_id, academic_year_id, status,
  summary, description, what_students_do, typical_session, goals, ideal_student, nature,
  join_type, grade_levels, prerequisites, experience_level, experience_notes, approx_participants, join_steps, signup_url,
  weekly_hours_min, weekly_hours_typical, weekly_hours_max, outside_work, weekend_commitment, evening_commitment,
  travel_required, overnight_travel, seasonal_variation, busy_periods, major_events_per_year, seasons,
  sponsor_names, contact_email, student_leaders, question_instructions, next_meeting_info,
  has_fees, fee_amount, fee_notes, equipment, transportation, published_at, last_verified_at, submitted_at)
values
  ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000001',
   '00000000-0000-4000-b000-000000000001', 'PUBLISHED',
   'A team science competition: build devices and test your knowledge across 23 events.',
   'Science Olympiad is a team competition with build, lab, and study events spanning biology, chemistry, physics, earth science, and engineering. Members pick 3-4 events and prepare with a partner.',
   'Study for knowledge events, build devices such as bridges and gliders, and practice lab skills with a partner.',
   'Quick announcements, then event partners split up to study, build, or take practice tests.',
   'Place at regional and state invitationals; learn science far beyond the classroom.',
   'Students who like science, building things, and friendly competition.',
   'COMPETITIVE', 'TRYOUT', '{9,10,11,12}', null, 'BEGINNER_FRIENDLY',
   'No experience needed. Freshmen are paired with experienced partners.', 45,
   'Come to the interest meeting in early September, then take the short placement test.', null,
   2, 4, 10, 'YES', 'YES', 'NO', 'YES', 'YES', 'YES',
   'January to April, before invitationals and the state tournament, builds need extra time.', 8, '{FALL,WINTER,SPRING}',
   'Ms. Patel', 'sponsor@naperville203.org', 'Captains: two seniors (names shared at the first meeting)',
   'Email Ms. Patel or stop by room 214 after school.', 'Room 214, Tuesdays after school.',
   'YES', 40, 'Covers tournament registration. Fee waivers are available.', 'Calculator; build materials are provided.',
   'Team bus to invitationals.', now() - interval '60 days', now() - interval '10 days', now() - interval '70 days'),
  ('00000000-0000-4000-d000-000000000002', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000002',
   '00000000-0000-4000-b000-000000000001', 'PUBLISHED',
   'Fast-paced buzzer quiz on science and math against other schools.',
   'Science Bowl is a Jeopardy-style quiz competition. Teams of four answer toss-up and bonus questions in biology, chemistry, physics, math, earth and space science, and energy.',
   'Practice buzzer rounds, review question sets, and compete at the regional Science Bowl.',
   'Two practice rounds on the buzzer system, then a review of missed questions.',
   'Qualify for the national finals; build quick recall.', 'Students who enjoy trivia and thinking fast.',
   'ACADEMIC', 'OPEN', '{9,10,11,12}', null, 'SOME_HELPFUL', 'Strong interest in science or math helps.', 16,
   'Just show up to any practice and tell the coach you are interested.', null,
   1, 2, 4, 'NO', 'NO', 'NO', 'YES', 'NO', 'YES', 'January and February before the regional.', 3, '{WINTER}',
   'Ms. Patel', 'sponsor@naperville203.org', null, 'Talk to Ms. Patel in room 214.', 'Room 214 on Thursdays.',
   'NO', null, null, null, 'Parents drive to the regional.', now() - interval '30 days', now() - interval '30 days', now() - interval '35 days'),
  ('00000000-0000-4000-d000-000000000003', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000003',
   '00000000-0000-4000-b000-000000000001', 'SUBMITTED',
   'Student-led service club that volunteers in Naperville.',
   'Key Club is part of Kiwanis International. Members plan and attend service projects across the community.',
   'Volunteer at food drives, tutoring, and community events.', 'Project sign-ups and a short service talk.',
   'Earn service hours while helping the community.', 'Anyone who wants to help others.',
   'SERVICE', 'OPEN', '{9,10,11,12}', null, 'NONE', null, 120,
   'Fill out the sign-up form at the first meeting.', null,
   1, 2, 5, 'YES', 'YES', 'NO', 'NO', 'NO', 'NO', null, 20, '{YEAR_ROUND}',
   'Mr. Lee', 'teacher@naperville203.org', null, 'Email Mr. Lee.', 'Cafeteria, first Monday of each month.',
   'YES', 15, 'Annual Key Club International dues.', null, null, null, now() - interval '3 days', now() - interval '3 days'),
  ('00000000-0000-4000-d000-000000000004', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000004',
   '00000000-0000-4000-b000-000000000001', 'DRAFT',
   'Sprints, distance, jumps, and throws.', null, null, null, null, null, 'COMPETITIVE',
   'OPEN', '{}', null, null, null, null, null, null,
   null, 10, null, null, null, null, null, null, null, null, null, '{SPRING}',
   'Coach Johnson', null, null, null, null, null, null, null, null, null, null, null, null),
  ('00000000-0000-4000-d000-000000000005', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-c000-000000000005',
   '00000000-0000-4000-b000-000000000001', 'SETUP',
   null, null, null, null, null, null, null, null, '{}', null, null, null, null, null, null,
   null, null, null, null, null, null, null, null, null, null, null, '{}',
   null, null, null, null, null, null, null, null, null, null, null, null, null),
  ('00000000-0000-4000-d000-000000000101', '00000000-0000-4000-a000-000000000002', '00000000-0000-4000-c000-000000000101',
   '00000000-0000-4000-b000-000000000003', 'PUBLISHED',
   'Design, build, and program competition robots.', 'Riverbend Robotics competes in FIRST Tech Challenge.',
   'Build and code robots.', 'Build sessions in the shop.', 'Compete at state.', 'Builders and coders.',
   'COMPETITIVE', 'APPLICATION', '{9,10,11,12}', null, 'BEGINNER_FRIENDLY', null, 25, 'Apply in September.', null,
   3, 6, 15, 'YES', 'YES', 'YES', 'YES', 'YES', 'YES', 'Build season, November to February.', 6, '{FALL,WINTER}',
   'Riverbend Coach', 'coach@riverbend-hs.test', null, 'Email the coach.', 'Room B12.',
   'NO', null, null, null, null, now() - interval '20 days', now() - interval '20 days', now() - interval '25 days');

-- Milestone 3: join answers, schedules, events.
update public.activity_profiles set join_any_time = 'NO', join_after_start = 'NO',
  join_window_start = '2026-08-24', join_window_end = '2026-09-18',
  join_window_note = 'Interest meeting in late August; placement test in mid-September.'
  where id = '00000000-0000-4000-d000-000000000001';
update public.activity_profiles set join_any_time = 'YES', join_after_start = 'YES'
  where id = '00000000-0000-4000-d000-000000000002';
update public.activity_profiles set join_any_time = 'YES', join_after_start = 'YES'
  where id = '00000000-0000-4000-d000-000000000003';
update public.activity_profiles set join_any_time = 'NO', join_after_start = 'VARIES'
  where id = '00000000-0000-4000-d000-000000000004';
update public.activity_profiles set join_any_time = 'NO', join_after_start = 'NO',
  join_window_start = '2026-09-01', join_window_end = '2026-09-30'
  where id = '00000000-0000-4000-d000-000000000101';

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
