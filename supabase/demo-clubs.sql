-- Fourteen made-up clubs, so that a demo of the site has something to show. No real clubs or people:
-- "example.org" is reserved for examples, so nobody has an address there. How to use this file:
-- docs/guides/going-online.md. It stops if the school already has a club, so it can't get into a real site.
do $$
declare
  v_school uuid;
  v_year public.academic_years;
  v_day date;
  v_monday date;
  v_club uuid;
  c record;
begin
  select id into v_school from public.schools where slug = 'nnhs';
  if v_school is null then
    raise exception 'Add the school first (step 5 of the guide).';
  end if;
  if exists (select 1 from public.activities where school_id = v_school) then
    raise exception 'This school already has clubs. The made-up ones are only for an empty demo.';
  end if;

  -- The school year, if nobody has entered one: from the second Wednesday of August to the last Friday
  -- of May. In June and July, that is the next one.
  select * into v_year from public.academic_years where school_id = v_school and is_current;
  if v_year.id is null then
    v_day := make_date(extract(year from current_date - interval '5 months')::int, 8, 8);
    v_day := v_day + (10 - extract(isodow from v_day)::int) % 7;
    insert into public.academic_years (school_id, label, start_date, end_date, is_current)
    select v_school, extract(year from v_day) || '-' || (extract(year from v_day) + 1), v_day, d - (extract(isodow from d)::int + 2) % 7, true
    from (select make_date(extract(year from v_day)::int + 1, 5, 31) as d) as may
    returning * into v_year;
  end if;
  -- Every date below is counted from the Monday of the first week of school, so it fits every year.
  v_monday := date_trunc('week', v_year.start_date)::date;

  if not exists (select 1 from public.school_hours where school_id = v_school) then
    -- Wednesdays start later.
    insert into public.school_hours (school_id, weekday, start_time, end_time)
    select v_school, d, case d when 3 then time '09:00' else time '07:45' end, '15:10' from generate_series(1, 5) as d;
  end if;
  if not exists (select 1 from public.school_days_off where school_id = v_school) then
    insert into public.school_days_off (school_id, name, first_date, last_date) values
      (v_school, 'Winter break', v_monday + 19 * 7, v_monday + 20 * 7 + 4),
      (v_school, 'Spring break', v_monday + 32 * 7, v_monday + 32 * 7 + 4);
  end if;

  -- A teacher's address needs an ending that the school knows.
  update public.schools set staff_email_domains = staff_email_domains || 'example.org'::text
  where id = v_school and not 'example.org' = any (staff_email_domains);

  -- The clubs. The first category is the main one. "checked" is false for a page with last year's answers.
  for c in
    select * from (values
      ('science-olympiad', 'Science Olympiad', 'COMPETITION_TEAM', '{STEM}', '{science,engineering,competition}', 'PUBLISHED', true,
       'A team science competition: build devices and test your knowledge across 23 events. Members pick 3-4 events in biology, chemistry, physics, earth science or engineering and prepare with a partner.',
       'Quick announcements, then event partners split up to study, build, or take practice tests.',
       '{COMPETITIVE,ACADEMIC}', 'BOTH', '{FALL,WINTER,SPRING}', 'NO', 45, 8,
       'TRYOUT', 'NO', 5 * 7 + 4, 'Interest meeting in late August. Placement test in mid-September.',
       '[{"name": "Ms. Patel", "title": "Head sponsor", "email": "ms.patel@example.org"}]',
       '[{"name": "Priya S.", "title": "Captain"}, {"name": "Marcus L.", "title": "Captain"}]'),
      ('science-bowl', 'Science Bowl', 'ACADEMIC_TEAM', '{STEM}', '{science,trivia,buzzer}', 'PUBLISHED', true,
       'Fast-paced buzzer quiz on science and math against other schools. Teams of four answer toss-up and bonus questions.',
       'Two practice rounds on the buzzer system, then a review of missed questions.',
       '{ACADEMIC,COMPETITIVE}', 'TEAM', '{WINTER,SPRING}', 'NO', 16, 3,
       'OPEN', 'YES', null, null,
       '[{"name": "Ms. Patel", "title": "Coach", "email": "ms.patel@example.org"}]', '[]'),
      ('stargazers', 'Stargazers', 'CLUB', '{STEM}', '{astronomy,telescope,planets}', 'PUBLISHED', true,
       'Look at planets, moons and galaxies through our two telescopes. We meet after dark on the football field when the sky is clear, and in the library when it is not.',
       'Set up the telescopes together, find three things in the sky, and warm up with hot chocolate.',
       '{RECREATIONAL,ACADEMIC}', 'BOTH', '{YEAR_ROUND}', 'NO', 25, 2,
       'OPEN', 'YES', null, 'Bring a warm jacket.',
       '[{"name": "Mr. Lee", "title": "Sponsor", "email": "mr.lee@example.org"}]', '[{"name": "Jordan Vale", "title": "President"}]'),
      ('jazz-band', 'Jazz Band', 'PERFORMING_ARTS', '{ARTS}', '{music,concert,instruments}', 'PUBLISHED', true,
       'An 18-piece band that plays swing, funk and Latin music at concerts and town events. You need at least a year of experience on your instrument.',
       'Warm up, work on two or three pieces, and end with everybody improvising.',
       '{CREATIVE}', 'TEAM', '{FALL,WINTER,SPRING}', 'NO', 18, 5,
       'AUDITION', 'NO', 4 * 7 + 4, 'Play one piece you like, and a scale.',
       '[{"name": "Mr. Rivera", "title": "Director", "email": "mr.rivera@example.org"}]', '[]'),
      ('stage-crew', 'Stage Crew', 'PERFORMING_ARTS', '{ARTS}', '{theater,lights,sound,building}', 'PUBLISHED', false,
       'Build the sets, hang the lights and run the sound for the fall play and the spring musical. Nobody expects you to know how a drill works. We show you.',
       'Safety talk, then groups for wood, paint, lights and sound.',
       '{CREATIVE,SERVICE}', 'TEAM', '{FALL,SPRING}', 'YES', 30, 2,
       'OPEN', 'YES', null, null,
       '[{"name": "Mr. Rivera", "title": "Director", "email": "mr.rivera@example.org"}]', '[]'),
      ('debate-workshop', 'Debate Workshop', 'ACADEMIC_TEAM', '{HUMANITIES}', '{speech,speaking,argument}', 'PUBLISHED', true,
       'Practice speaking in front of people, building an argument, and changing your mind. We run a short debate at every meeting and give each other feedback.',
       'A warm-up question, one debate in small groups, and feedback.',
       '{COMPETITIVE,ACADEMIC}', 'BOTH', '{FALL,WINTER,SPRING}', 'NO', 22, 4,
       'OPEN', 'YES', null, 'If you want to compete, talk to Mrs. Okafor first.',
       '[{"name": "Mrs. Okafor", "title": "Coach", "email": "mrs.okafor@example.org"}]', '[{"name": "Riley Marsh", "title": "Captain"}]'),
      ('student-news', 'Student News', 'PUBLICATION_MEDIA', '{HUMANITIES,ARTS}', '{journalism,writing,photography}', 'PUBLISHED', true,
       'Write, photograph and lay out the monthly school news. Every member picks one story per issue, from the cafeteria menu to an interview with the principal.',
       'Pitch stories on Monday, write during the week, and lay out the pages before the deadline.',
       '{CREATIVE,ACADEMIC}', 'TEAM', '{YEAR_ROUND}', 'NO', 14, 9,
       'APPLICATION', 'NO', 25 * 7 + 4, 'Send in one short text or three photos.',
       '[{"name": "Mrs. Okafor", "title": "Adviser", "email": "mrs.okafor@example.org"}]', '[]'),
      ('small-business-lab', 'Small Business Lab', 'CLUB', '{BUSINESS}', '{money,marketing,startup}', 'PUBLISHED', true,
       'Come up with a product, make it, and sell it at the winter market. Along the way you learn how prices, ads and a budget work.',
       'A short lesson with an example, then teams work on their product.',
       '{ACADEMIC,CREATIVE}', 'TEAM', '{FALL,WINTER}', 'NO', 20, 1,
       'OPEN', 'YES', null, null,
       '[{"name": "Mr. Bello", "title": "Sponsor", "email": "mr.bello@example.org"}]', '[]'),
      ('cooking-around-the-world', 'Cooking Around the World', 'CLUB', '{LANGUAGE_CULTURE,RECREATION}', '{food,countries}', 'PUBLISHED', true,
       'Each month we pick a country, learn about its food, and cook one dish together in the school kitchen.',
       'Read the recipe, cook in groups of four, eat together, and clean up.',
       '{CREATIVE,RECREATIONAL}', 'TEAM', '{YEAR_ROUND}', 'NO', 24, null,
       'APPLICATION', 'NO', 7 * 7 + 3, 'The kitchen has room for 24 people. Tell us about food allergies.',
       '[{"name": "Mr. Bello", "title": "Sponsor", "email": "mr.bello@example.org"}]', '[]'),
      ('board-game-guild', 'Board Game Guild', 'RECREATION', '{RECREATION}', '{games,friends}', 'PUBLISHED', false,
       'Come play new and classic board games with friends. Bring your own or borrow one from our shelf. We teach the rules, so you never need to know a game before you come.',
       'Pick a table, learn a game, and play.',
       '{RECREATIONAL}', 'BOTH', '{YEAR_ROUND}', 'NO', 35, 2,
       'OPEN', 'YES', null, null,
       '[{"name": "Mr. Lee", "title": "Sponsor", "email": "mr.lee@example.org"}]', '[]'),
      ('future-health-careers', 'Future Health Careers', 'CLUB', '{MEDICAL,STEM}', '{doctor,nurse,"first aid"}', 'PUBLISHED', true,
       'Meet nurses, paramedics and doctors, practice first aid, and find out which job in health care could fit you.',
       'A guest or a hands-on exercise, then time for questions.',
       '{ACADEMIC,SERVICE}', 'BOTH', '{FALL,WINTER,SPRING}', 'YES', 40, 3,
       'OPEN', 'YES', null, null,
       '[{"name": "Mrs. Okafor", "title": "Sponsor", "email": "mrs.okafor@example.org"}]', '[]'),
      ('recycling-crew', 'Recycling Crew', 'SERVICE_ORGANIZATION', '{SERVICE_LEADERSHIP}', '{volunteering,environment}', 'PUBLISHED', true,
       'We empty the blue bins in all classrooms once a week and plan the Earth Day clean-up. Half an hour, good company, and service hours.',
       'Take a cart and a hallway, then sort everything together.',
       '{SERVICE}', 'TEAM', '{YEAR_ROUND}', 'YES', 12, 1,
       'OPEN', 'YES', null, null, '[{"name": "Mr. Lee", "title": "Sponsor"}]', '[]'),
      ('kite-club', 'Kite Club', 'CLUB', '{RECREATION,ARTS}', '{outside,building,wind}', 'SUBMITTED', true,
       'Build your own kite from paper, wood or old umbrellas, and fly it on the south field.',
       'Build inside, or fly outside when there is wind.',
       '{RECREATIONAL,CREATIVE}', 'INDIVIDUAL', '{FALL,SPRING}', 'NO', 10, 1,
       'OPEN', 'YES', null, null,
       '[{"name": "Mr. Rivera", "title": "Sponsor", "email": "mr.rivera@example.org"}]', '[]'),
      ('chess-corner', 'Chess Corner', 'RECREATION', '{RECREATION}', '{chess,games}', 'DRAFT', null,
       null, null, '{}', null, '{}', null, null, null, null, null, null, null, '[]', '[]')
    ) as club(slug, name, format, categories, tags, status, checked, summary, typical_session, natures, team_format, seasons,
              service_hours, members, big_events, join_type, join_any_time, join_until, join_note, sponsors, leaders)
  loop
    insert into public.activities (school_id, slug, name, activity_type_id, tags)
    select v_school, c.slug, c.name, t.id, c.tags::text[] from public.activity_types t where t.school_id = v_school and t.code = c.format
    returning id into v_club;

    insert into public.activity_categories (activity_id, category_id, school_id, is_primary)
    select v_club, k.id, v_school, k.code = (c.categories::text[])[1]
    from public.categories k where k.school_id = v_school and k.code = any (c.categories::text[]);

    insert into public.activity_profiles (
      school_id, activity_id, academic_year_id, status, submitted_at, published_at, last_verified_at, carried_over_at,
      summary, typical_session, natures, team_format, seasons, service_hours, approx_participants, major_events_per_year,
      join_type, join_any_time, join_window_end, join_window_note, sponsors, student_leaders)
    values (
      v_school, v_club, v_year.id, c.status::public.profile_status,
      case when c.status <> 'DRAFT' then now() - interval '3 days' end, case when c.status = 'PUBLISHED' then now() - interval '2 days' end,
      case when c.checked then now() - interval '1 day' end, case when not c.checked then now() - interval '3 days' end,
      c.summary, c.typical_session, c.natures::public.activity_nature[], c.team_format::public.team_format, c.seasons::public.season[],
      c.service_hours::public.answer, c.members, c.big_events, c.join_type::public.join_type, c.join_any_time::public.answer,
      v_monday + c.join_until, c.join_note, c.sponsors::jsonb, c.leaders::jsonb);

    -- The teacher waits in the administrator's list, because they never signed in.
    insert into public.activity_staff_invites (activity_id, school_id, email)
    select v_club, v_school, teacher ->> 'email' from jsonb_array_elements(c.sponsors::jsonb) as teacher where teacher ->> 'email' is not null;
  end loop;

  -- When they meet. "weeks" counts from the first week of school (0).
  insert into public.recurring_meetings (school_id, activity_id, profile_id, title, recurrence_type, weekdays, month_weeks,
    start_time, end_time, start_date, end_date, location, attendance_requirement, schedule_precision, notes, sort_order)
  select v_school, a.id, p.id, m.title, m.repeats::public.recurrence_type, m.days::smallint[], m.month_weeks::smallint[],
    m.starts::time, m.ends::time, greatest(v_monday + m.weeks[1] * 7, v_year.start_date), least(v_monday + m.weeks[2] * 7 + 6, v_year.end_date),
    m.place, m.attendance::public.attendance_requirement, m.how_sure::public.schedule_precision, m.notes, m.sort_order
  from (values
    ('science-olympiad', 1, 'Team practice', 'WEEKLY', '{2}', '{}', '15:30', '17:00', array[4, 36], 'Room 214', 'REQUIRED', 'EXACT', null),
    ('science-olympiad', 2, 'Build sessions', 'WEEKLY', '{4}', '{}', '15:30', '17:30', array[21, 36], 'Engineering lab', 'OPTIONAL', 'APPROXIMATE', 'Extra build time before the tournaments.'),
    ('science-bowl', 1, 'Practice', 'WEEKLY', '{4}', '{}', '15:30', '16:30', array[12, 40], 'Room 214', 'OPTIONAL', 'EXACT', null),
    ('stargazers', 1, 'Star night', 'MONTHLY', '{5}', '{2}', '19:30', '21:00', array[2, 41], 'Football field', 'OPTIONAL', 'EXACT', null),
    ('jazz-band', 1, 'Rehearsal', 'WEEKLY', '{1,4}', '{}', '07:00', '07:40', array[5, 40], 'Band room', 'REQUIRED', 'EXACT', null),
    ('stage-crew', 1, 'Work session', 'WEEKLY', '{3}', '{}', '15:30', '17:30', array[3, 38], 'Auditorium', 'OPTIONAL', 'EXACT', null),
    ('debate-workshop', 1, 'Meeting', 'WEEKLY', '{1}', '{}', '15:20', '16:30', array[2, 38], 'Room 305', 'REQUIRED', 'EXACT', null),
    ('student-news', 1, 'News meeting', 'WEEKLY', '{1}', '{}', '15:20', '16:20', array[1, 40], 'Room 142', 'REQUIRED', 'EXACT', null),
    ('small-business-lab', 1, 'Meeting', 'WEEKLY', '{2}', '{}', '15:20', '16:20', array[2, 30], 'Room 118', 'REQUIRED', 'EXACT', null),
    ('cooking-around-the-world', 1, 'Cooking', 'MONTHLY', '{4}', '{1}', '15:20', '17:00', array[7, 40], 'School kitchen', 'REQUIRED', 'EXACT', null),
    ('board-game-guild', 1, 'Game afternoon', 'WEEKLY', '{5}', '{}', '15:15', '16:45', array[1, 41], 'Library', 'OPTIONAL', 'EXACT', null),
    ('future-health-careers', 1, 'Meeting', 'MONTHLY', '{3}', '{1,3}', '15:20', '16:20', array[2, 40], 'Room 201', 'OPTIONAL', 'EXACT', null),
    ('recycling-crew', 1, 'Collection', 'WEEKLY', '{5}', '{}', '15:15', '15:45', array[1, 41], 'Main entrance', 'REQUIRED', 'EXACT', null),
    ('kite-club', 1, 'Meeting', 'WEEKLY', '{3}', '{}', '15:20', '16:20', array[3, 40], 'Room 118', 'OPTIONAL', 'EXACT', null)
  ) as m(slug, sort_order, title, repeats, days, month_weeks, starts, ends, weeks, place, attendance, how_sure, notes)
  join public.activities a on a.school_id = v_school and a.slug = m.slug
  join public.activity_profiles p on p.activity_id = a.id;

  -- Events. The day counts from the first Monday (0), so 27 * 7 + 5 is the Saturday of week 27.
  insert into public.activity_events (school_id, activity_id, profile_id, title, event_type, starts_at, ends_at, all_day, location,
    attendance_requirement, event_status, description, travel_note)
  select v_school, a.id, p.id, e.title, e.kind::public.event_type,
    (v_monday + e.day + coalesce(e.starts, '00:00')::time) at time zone s.timezone, (v_monday + e.day + e.ends::time) at time zone s.timezone,
    e.starts is null, e.place, e.attendance::public.attendance_requirement, e.how_sure::public.event_status, e.description, e.travel
  from (values
    ('science-olympiad', 'Placement test', 'TRYOUT', 5 * 7 + 1, '15:30', '17:00', 'Room 214', 'REQUIRED', 'CONFIRMED', 'A short test that helps to place new members into events.', null),
    ('science-olympiad', 'Regional tournament', 'TOURNAMENT', 27 * 7 + 5, '07:00', '17:00', 'A college nearby', 'REQUIRED', 'CONFIRMED', null, 'The team bus leaves at 6:30 AM.'),
    ('science-olympiad', 'State tournament', 'TOURNAMENT', 36 * 7 + 5, null, null, 'State university', 'REQUIRED', 'TENTATIVE', 'Only if we qualify at regionals.', 'Overnight trip.'),
    ('science-bowl', 'Regional Science Bowl', 'COMPETITION', 25 * 7 + 5, '08:00', '15:00', 'A lab nearby', 'OPTIONAL', 'CONFIRMED', null, 'Parents drive.'),
    ('stargazers', 'Night of the planets', 'SPECIAL_MEETING', 33 * 7 + 5, '20:00', '22:30', 'Football field', 'OPTIONAL', 'CONFIRMED', 'Families are welcome.', null),
    ('jazz-band', 'Winter concert', 'CONCERT', 17 * 7 + 3, '19:00', '20:30', 'Auditorium', 'REQUIRED', 'CONFIRMED', null, null),
    ('jazz-band', 'Spring concert', 'CONCERT', 39 * 7 + 3, '19:00', '20:30', 'Auditorium', 'REQUIRED', 'CONFIRMED', null, null),
    ('stage-crew', 'Spring musical', 'PERFORMANCE', 35 * 7 + 4, '18:00', '22:00', 'Auditorium', 'REQUIRED', 'CONFIRMED', null, null),
    ('debate-workshop', 'Home tournament', 'TOURNAMENT', 26 * 7 + 5, '08:00', '16:00', 'Classrooms on the first floor', 'OPTIONAL', 'CONFIRMED', 'We also need helpers to keep time.', null),
    ('small-business-lab', 'Winter market', 'SPECIAL_MEETING', 17 * 7 + 5, '10:00', '14:00', 'Cafeteria', 'REQUIRED', 'CONFIRMED', null, null),
    ('board-game-guild', 'Family game night', 'SPECIAL_MEETING', 30 * 7 + 4, '18:00', '20:30', 'Library', 'OPTIONAL', 'CONFIRMED', 'Snacks, and a small tournament.', null),
    ('future-health-careers', 'First aid day', 'SPECIAL_MEETING', 29 * 7 + 5, '09:00', '13:00', 'Gym', 'OPTIONAL', 'CONFIRMED', null, null),
    ('recycling-crew', 'Earth Day clean-up', 'VOLUNTEER_EVENT', 36 * 7 + 3, '15:15', '17:15', 'Around the school', 'OPTIONAL', 'CONFIRMED', null, null)
  ) as e(slug, title, kind, day, starts, ends, place, attendance, how_sure, description, travel)
  join public.schools s on s.id = v_school
  join public.activities a on a.school_id = v_school and a.slug = e.slug
  join public.activity_profiles p on p.activity_id = a.id;
end $$;

select a.name, p.status
from public.activities a join public.activity_profiles p on p.activity_id = a.id
order by a.name;
