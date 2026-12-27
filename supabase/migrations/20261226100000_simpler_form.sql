-- A simpler activity form (2026-12-26). See docs/decisions/013-simpler-form.md.
-- * Removed questions, with their answers: what the group does during the year, hours per week,
--   weekend commitment, experience, member limit, email for questions, next meeting, stay in touch,
--   travel, dues, and the notes about service hours.
-- * "A mix" is no longer a style: several styles can be chosen.
-- * Student leaders can have an email next to their name, like teachers.

-- ---------------------------------------------------------------------------------------------
-- Removed questions
-- ---------------------------------------------------------------------------------------------
alter table public.activity_profiles drop constraint profiles_hours_order;
alter table public.activity_profiles
  drop column what_we_do,
  drop column weekly_hours_typical,
  drop column weekly_hours_max,
  drop column weekend_commitment,
  drop column experience_level,
  drop column experience_notes,
  drop column max_participants,
  drop column contact_email,
  drop column next_meeting_info,
  drop column stay_in_touch,
  drop column service_hours_notes,
  drop column travel,
  drop column travel_notes,
  drop column dues,
  drop column dues_notes;

drop type public.experience_level;

-- Postgres can't take a value out of an enum, so the type is made again without it.
update public.activity_profiles set natures = array_remove(natures, 'MIXED') where 'MIXED' = any (natures);
alter type public.activity_nature rename to activity_nature_old;
create type public.activity_nature as enum ('COMPETITIVE', 'RECREATIONAL', 'SERVICE', 'CREATIVE', 'ACADEMIC');
alter table public.activity_profiles
  alter column natures drop default,
  alter column natures type public.activity_nature[] using natures::text[]::public.activity_nature[],
  alter column natures set default '{}';
drop type public.activity_nature_old;

-- ---------------------------------------------------------------------------------------------
-- People: teachers and student leaders have the same three answers.
-- ---------------------------------------------------------------------------------------------
alter table public.activity_profiles
  drop constraint profiles_sponsors,
  drop constraint profiles_student_leaders;
drop function private.valid_people(jsonb, integer, boolean);

create function private.valid_people(p_people jsonb, p_max integer) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  v_person jsonb;
begin
  if jsonb_typeof(p_people) is distinct from 'array' or jsonb_array_length(p_people) > p_max then
    return false;
  end if;
  for v_person in select value from jsonb_array_elements(p_people) loop
    if jsonb_typeof(v_person) <> 'object' then
      return false;
    end if;
    -- Only "name" (required), "title" and "email" (both optional) are allowed.
    if (v_person - 'name' - 'title' - 'email') <> '{}'::jsonb then
      return false;
    end if;
    if jsonb_typeof(v_person -> 'name') is distinct from 'string' then
      return false;
    end if;
    if char_length(btrim(v_person ->> 'name')) not between 1 and 100 then
      return false;
    end if;
    if coalesce(jsonb_typeof(v_person -> 'title'), 'null') not in ('string', 'null') then
      return false;
    end if;
    if char_length(coalesce(v_person ->> 'title', '')) > 100 then
      return false;
    end if;
    if coalesce(jsonb_typeof(v_person -> 'email'), 'null') not in ('string', 'null') then
      return false;
    end if;
    if (v_person ->> 'email') is not null
       and (char_length(v_person ->> 'email') > 254 or (v_person ->> 'email') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
      return false;
    end if;
  end loop;
  return true;
end;
$$;
revoke execute on function private.valid_people(jsonb, integer) from public, anon;
-- CHECK constraints run with the caller's rights, so signed-in editors need to execute it.
grant execute on function private.valid_people(jsonb, integer) to authenticated;

alter table public.activity_profiles
  add constraint profiles_sponsors check (private.valid_people(sponsors, 10)),
  add constraint profiles_student_leaders check (private.valid_people(student_leaders, 20));

-- ---------------------------------------------------------------------------------------------
-- Imports: the same function as before, without the removed questions.
-- ---------------------------------------------------------------------------------------------
-- Saves an import's answers on an activity's current-year profile.
-- NEW: the draft is empty, so everything is saved.
-- FILL: only answers that are blank. Whatever a teacher typed stays.
-- REPLACE: the document's answers win, but an answer the document doesn't have is left alone.
-- Name, format and categories of an activity that was already on the site are never changed.
create or replace function private.apply_import_answers(p_activity_id uuid, p_answers jsonb, p_mode public.import_item_mode) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.activity_profiles;
  v_old jsonb;
  v_new jsonb := '{}'::jsonb;
  v_given jsonb := coalesce(p_answers -> 'profile', '{}'::jsonb);
  -- Questions that only make sense together are filled in or replaced together, so a teacher's
  -- "Tryout" never ends up next to the document's explanation of "Other".
  v_groups constant jsonb := '[
    ["summary"], ["team_format"], ["typical_session"], ["natures"], ["service_hours"],
    ["join_type", "join_type_other"], ["join_any_time", "join_window_end", "join_window_note"],
    ["approx_participants"], ["signup_url"], ["major_events_per_year"], ["seasons"],
    ["sponsors"], ["student_leaders"], ["website_url"], ["social_links"]
  ]'::jsonb;
  v_group jsonb;
  v_key text;
  v_document_has boolean;
  v_site_has boolean;
  v_meetings jsonb := coalesce(p_answers -> 'meetings', '[]'::jsonb);
  v_schedule_notes text := nullif(btrim(v_given ->> 'schedule_notes'), '');
  v_old_meetings uuid[];
  v_leaders jsonb;
begin
  select * into v_profile from public.activity_profiles p
  where p.activity_id = p_activity_id and p.academic_year_id = private.current_academic_year(p.school_id)
  for update;
  if not found then
    raise exception 'This activity has no page for the current school year.' using errcode = '23514';
  end if;
  v_old := to_jsonb(v_profile);

  for v_group in select value from jsonb_array_elements(v_groups) loop
    select coalesce(bool_or(not private.is_blank(v_given -> k)), false), coalesce(bool_or(not private.is_blank(v_old -> k)), false)
      into v_document_has, v_site_has
    from jsonb_array_elements_text(v_group) as k;
    -- team_format was the AI's choice, not the document's, so it never replaces a teacher's answer.
    if v_document_has and (not v_site_has or (p_mode = 'REPLACE' and v_group <> '["team_format"]'::jsonb)) then
      for v_key in select value from jsonb_array_elements_text(v_group) loop
        -- An answer the document lacks goes back to blank, unless blank isn't a value it can have.
        v_new := v_new || jsonb_build_object(v_key, case
          when not private.is_blank(v_given -> v_key) then v_given -> v_key
          when jsonb_typeof(v_old -> v_key) = 'array' then '[]'::jsonb
          else 'null'::jsonb end);
      end loop;
    end if;
  end loop;

  -- A document's student leaders never have emails, so the ones typed on the site stay.
  if v_new ? 'student_leaders' then
    select coalesce(jsonb_agg(d.person || coalesce((
      select jsonb_build_object('email', s.person ->> 'email') from jsonb_array_elements(v_old -> 'student_leaders') as s (person)
      where lower(btrim(s.person ->> 'name')) = lower(btrim(d.person ->> 'name')) and s.person ->> 'email' is not null limit 1), '{}'::jsonb)
      order by d.position), '[]'::jsonb) into v_leaders
    from jsonb_array_elements(v_new -> 'student_leaders') with ordinality as d (person, position);
    v_new := v_new || jsonb_build_object('student_leaders', v_leaders);
  end if;

  -- The schedule is one answer: meeting times and the notes about them.
  if (jsonb_array_length(v_meetings) > 0 or v_schedule_notes is not null)
     and (p_mode in ('NEW', 'REPLACE') or (
       nullif(btrim(v_profile.schedule_notes), '') is null
       and not exists (select 1 from public.recurring_meetings m where m.profile_id = v_profile.id))) then
    select coalesce(array_agg(m.id), '{}') into v_old_meetings from public.recurring_meetings m where m.profile_id = v_profile.id;
    insert into public.recurring_meetings (
      school_id, activity_id, profile_id, title, recurrence_type, weekdays, month_weeks, start_time, end_time,
      start_date, end_date, season, location, attendance_requirement, schedule_precision, notes, sort_order)
    select v_profile.school_id, p_activity_id, v_profile.id, m.title, m.recurrence_type,
      coalesce(m.weekdays, '{}'), coalesce(m.month_weeks, '{}'), m.start_time, m.end_time,
      m.start_date, m.end_date, m.season, m.location,
      -- Students see nothing about attendance for VARIES, so nothing is claimed that nobody wrote.
      coalesce(m.attendance_requirement, 'VARIES'), coalesce(m.schedule_precision, 'EXACT'), m.notes,
      (row_number() over ())::integer
    from jsonb_to_recordset(v_meetings) as m (
      title text, recurrence_type public.recurrence_type, weekdays smallint[], month_weeks smallint[],
      start_time time, end_time time, start_date date, end_date date, season public.season, location text,
      attendance_requirement public.attendance_requirement, schedule_precision public.schedule_precision, notes text);
    v_new := v_new || jsonb_build_object('schedule_notes', v_schedule_notes);
  end if;

  v_profile := jsonb_populate_record(v_profile, v_new);
  update public.activity_profiles p set
    summary = v_profile.summary, team_format = v_profile.team_format, typical_session = v_profile.typical_session,
    natures = v_profile.natures, service_hours = v_profile.service_hours,
    join_type = v_profile.join_type, join_type_other = v_profile.join_type_other,
    join_any_time = v_profile.join_any_time, join_window_end = v_profile.join_window_end, join_window_note = v_profile.join_window_note,
    approx_participants = v_profile.approx_participants, signup_url = v_profile.signup_url,
    major_events_per_year = v_profile.major_events_per_year,
    seasons = v_profile.seasons, schedule_notes = v_profile.schedule_notes,
    sponsors = v_profile.sponsors, student_leaders = v_profile.student_leaders,
    website_url = v_profile.website_url, social_links = v_profile.social_links,
    imported_at = now()
  where p.id = v_profile.id;

  -- The old times go last, so the schedule is never empty while the page is published.
  if v_old_meetings is not null then
    delete from public.recurring_meetings m where m.id = any (v_old_meetings);
  end if;

  -- Events are only ever added: when there are none yet, or (REPLACE) when that one is missing.
  if p_mode <> 'FILL' or not exists (select 1 from public.activity_events e where e.profile_id = v_profile.id) then
    insert into public.activity_events (
      school_id, activity_id, profile_id, title, event_type, starts_at, ends_at, all_day, location,
      attendance_requirement, event_status, description, external_url, travel_note)
    select v_profile.school_id, p_activity_id, v_profile.id, e.title, e.event_type, e.starts_at, e.ends_at,
      coalesce(e.all_day, false), e.location, coalesce(e.attendance_requirement, 'VARIES'),
      coalesce(e.event_status, 'CONFIRMED'), e.description, e.external_url, e.travel_note
    from jsonb_to_recordset(coalesce(p_answers -> 'events', '[]'::jsonb)) as e (
      title text, event_type public.event_type, starts_at timestamptz, ends_at timestamptz, all_day boolean, location text,
      attendance_requirement public.attendance_requirement, event_status public.event_status, description text,
      external_url text, travel_note text)
    where not exists (
      select 1 from public.activity_events x
      where x.profile_id = v_profile.id and lower(x.title) = lower(e.title) and x.starts_at = e.starts_at);
  end if;

  -- Keywords make group names searchable ("jazz" finds the band page).
  update public.activities a
  set tags = array(select jsonb_array_elements_text(p_answers -> 'tags') limit 20), updated_at = now(), updated_by = auth.uid()
  where a.id = p_activity_id and cardinality(a.tags) = 0 and jsonb_typeof(p_answers -> 'tags') = 'array'
    and jsonb_array_length(p_answers -> 'tags') > 0;
end;
$$;
