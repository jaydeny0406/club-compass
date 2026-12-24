-- Club directory import (2026-12-23), part 2 of 2. See docs/decisions/012-directory-import.md.
-- * Optional club page sections: what we do, service hours, travel, dues and fees, stay in touch.
-- * Teachers can have an email next to their name (student leaders never do).
-- * Monthly meetings, and meetings that only have a start time.
-- * Editing access by email: a teacher who has never signed in gets it the first time they do.
-- * Imports: an admin uploads the school's directory, checks what was read, and publishes it.

-- ---------------------------------------------------------------------------------------------
-- Optional sections. None are required to publish, and empty ones are hidden from students.
-- ---------------------------------------------------------------------------------------------
alter table public.activity_profiles
  add column what_we_do text check (what_we_do is null or char_length(what_we_do) <= 3000),
  add column service_hours public.answer,
  add column service_hours_notes text check (service_hours_notes is null or char_length(service_hours_notes) <= 2000),
  add column travel public.answer,
  add column travel_notes text check (travel_notes is null or char_length(travel_notes) <= 2000),
  add column dues public.answer,
  add column dues_notes text check (dues_notes is null or char_length(dues_notes) <= 2000),
  add column stay_in_touch text check (stay_in_touch is null or char_length(stay_in_touch) <= 1000),
  -- Set only by an import. Until staff confirm the page, they see a note asking them to check it.
  add column imported_at timestamptz;

grant update (
  what_we_do, service_hours, service_hours_notes, travel, travel_notes, dues, dues_notes, stay_in_touch
) on public.activity_profiles to authenticated;

-- ---------------------------------------------------------------------------------------------
-- People: teachers, coaches and sponsors may have an "email"; student leaders may not.
-- ---------------------------------------------------------------------------------------------
alter table public.activity_profiles
  drop constraint profiles_sponsors,
  drop constraint profiles_student_leaders;
drop function private.valid_people(jsonb, integer);

create function private.valid_people(p_people jsonb, p_max integer, p_allow_email boolean) returns boolean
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
    -- Only "name" (required), "title" (optional) and, for staff, "email" (optional) are allowed.
    if (v_person - 'name' - 'title' - (case when p_allow_email then 'email' else 'name' end)) <> '{}'::jsonb then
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
grant execute on function private.valid_people(jsonb, integer, boolean) to authenticated;

alter table public.activity_profiles
  add constraint profiles_sponsors check (private.valid_people(sponsors, 10, true)),
  add constraint profiles_student_leaders check (private.valid_people(student_leaders, 20, false));

-- ---------------------------------------------------------------------------------------------
-- Meetings: "first and third Monday of the month", and a start time without an end time.
-- ---------------------------------------------------------------------------------------------
alter table public.recurring_meetings
  -- Which weeks of the month a MONTHLY meeting falls on; -1 is the last one. Empty: it changes.
  add column month_weeks smallint[] not null default '{}',
  drop constraint meetings_shape,
  add constraint meetings_month_weeks check (
    month_weeks <@ array[1, 2, 3, 4, -1]::smallint[]
    and (recurrence_type = 'MONTHLY' or cardinality(month_weeks) = 0)),
  add constraint meetings_end_needs_start check (end_time is null or start_time is not null),
  -- A regular meeting needs days and a start time. Monthly and "varies" can be explained in the
  -- notes instead ("See the announcements for each month's date").
  add constraint meetings_shape check (
    (recurrence_type in ('WEEKLY', 'BIWEEKLY') and cardinality(weekdays) > 0 and start_time is not null)
    or (recurrence_type = 'MONTHLY' and (
      (cardinality(weekdays) > 0 and start_time is not null) or char_length(btrim(coalesce(notes, ''))) > 0))
    or (recurrence_type = 'VARIES' and char_length(btrim(coalesce(notes, ''))) > 0));

grant insert (month_weeks), update (month_weeks) on public.recurring_meetings to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Editing access by email. Someone with a staff account gets it at once; everyone else gets it
-- when their account joins the school (claim_school_memberships, with a verified Google address).
-- ---------------------------------------------------------------------------------------------
create table public.activity_staff_invites (
  activity_id uuid not null,
  school_id uuid not null,
  email text not null check (
    email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  title text check (title is null or char_length(btrim(title)) between 1 and 60),
  created_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (activity_id, email),
  foreign key (activity_id, school_id) references public.activities (id, school_id) on delete cascade
);
create index activity_staff_invites_email on public.activity_staff_invites (school_id, email);

-- Only the school's own staff addresses, so a student or outside address can never be let in.
create function private.guard_staff_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.schools s
    where s.id = new.school_id and split_part(new.email, '@', 2) = any (s.staff_email_domains)
  ) then
    raise exception '% is not a staff email address at this school.', new.email using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger guard before insert or update on public.activity_staff_invites
  for each row execute function private.guard_staff_invite();
create trigger stamp before insert on public.activity_staff_invites
  for each row execute function private.stamp_created_by();

-- Callers must check that the signed-in user is an admin first.
create function private.give_edit_access(p_activity_id uuid, p_school_id uuid, p_email text, p_title text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_title text := nullif(btrim(left(btrim(coalesce(p_title, '')), 60)), '');
  v_user uuid;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter an email address like name@school.org.' using errcode = '23514';
  end if;

  select u.id into v_user
  from auth.users u
  join public.school_memberships m
    on m.user_id = u.id and m.school_id = p_school_id and m.is_active and m.role in ('STAFF', 'ADMIN')
  where lower(u.email) = v_email and u.email_confirmed_at is not null
  limit 1;

  if v_user is not null then
    insert into public.activity_staff (activity_id, user_id, school_id, title)
    values (p_activity_id, v_user, p_school_id, v_title)
    on conflict (activity_id, user_id) do nothing;
    delete from public.activity_staff_invites where activity_id = p_activity_id and email = v_email;
    return 'ASSIGNED';
  end if;

  insert into public.activity_staff_invites (activity_id, school_id, email, title)
  values (p_activity_id, p_school_id, v_email, v_title)
  on conflict (activity_id, email) do update
    set title = coalesce(excluded.title, public.activity_staff_invites.title);
  return 'INVITED';
end;
$$;

-- Lets one teacher edit one activity. Returns ASSIGNED (they have an account) or INVITED.
create function public.assign_activity_editor(p_activity_id uuid, p_email text, p_title text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  select a.school_id into v_school from public.activities a where a.id = p_activity_id;
  if v_school is null or not private.is_admin(v_school) then
    raise exception 'Only an administrator can choose who edits an activity.' using errcode = '42501';
  end if;
  return private.give_edit_access(p_activity_id, v_school, p_email, p_title);
end;
$$;

-- When a teacher joins the school (or becomes active staff again), waiting access becomes real.
create function private.accept_staff_invites() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_invite public.activity_staff_invites;
begin
  if not new.is_active or new.role not in ('STAFF', 'ADMIN') then
    return null;
  end if;
  select lower(u.email) into v_email
  from auth.users u where u.id = new.user_id and u.email_confirmed_at is not null;
  if v_email is null then
    return null;
  end if;

  for v_invite in
    delete from public.activity_staff_invites i
    where i.school_id = new.school_id and i.email = v_email
    returning i.*
  loop
    insert into public.activity_staff (activity_id, user_id, school_id, title)
    values (v_invite.activity_id, new.user_id, v_invite.school_id, v_invite.title)
    on conflict (activity_id, user_id) do nothing;
    -- The insert trigger records the teacher; keep the administrator who gave the access instead.
    update public.activity_staff set created_by = v_invite.created_by
    where activity_id = v_invite.activity_id and user_id = new.user_id;
  end loop;
  return null;
end;
$$;
create trigger accept_invites after insert or update of role, is_active on public.school_memberships
  for each row execute function private.accept_staff_invites();

-- ---------------------------------------------------------------------------------------------
-- Imports
-- ---------------------------------------------------------------------------------------------
create type public.import_status as enum ('FINDING', 'READING', 'CHECKING', 'DONE');
create type public.import_item_status as enum (
  'WAITING', 'READING', 'READY', 'FAILED', 'SKIPPED', 'PUBLISHED', 'HANDED_OVER');
-- NEW: a club that wasn't on the site. FILL: only add answers that are blank. REPLACE: use the
-- document's answers wherever it has one.
create type public.import_item_mode as enum ('NEW', 'FILL', 'REPLACE');

create table public.directory_imports (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  file_name text not null check (char_length(btrim(file_name)) between 1 and 200),
  file_kind text not null check (file_kind in ('PDF', 'WORD', 'SPREADSHEET', 'TEXT')),
  status public.import_status not null default 'FINDING',
  -- AI: read by the outside AI service. PRACTICE: the made-up directory, with saved answers.
  reader text not null default 'AI' check (reader in ('AI', 'PRACTICE')),
  -- When the admin confirmed the school allows this document to be read by the AI service.
  ai_allowed_at timestamptz,
  -- The document's text, with student emails taken out. Erased when the import is done.
  source_text text check (source_text is null or char_length(source_text) <= 800000),
  -- What the document mentions that wasn't added: [{"name": "Girls' Golf", "reason": "SPORT"}, ...]
  left_out jsonb not null default '[]'::jsonb check (jsonb_typeof(left_out) = 'array'),
  -- AI tokens used, to show about what the import cost.
  usage jsonb not null default '{}'::jsonb check (jsonb_typeof(usage) = 'object'),
  created_by uuid references public.user_profiles (id) on delete set null,
  updated_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, school_id),
  constraint imports_ai_allowed check (reader = 'PRACTICE' or ai_allowed_at is not null)
);
create index directory_imports_school on public.directory_imports (school_id, created_at desc);

-- One row per club found in the document.
create table public.directory_import_items (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null,
  school_id uuid not null,
  position integer not null,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  -- Which lines of source_text are about this club: [[12, 40], [310, 312]]
  line_ranges jsonb not null default '[]'::jsonb check (jsonb_typeof(line_ranges) = 'array'),
  status public.import_item_status not null default 'WAITING',
  mode public.import_item_mode not null default 'NEW',
  -- The hidden draft made for this club, or the activity it adds to.
  activity_id uuid,
  -- What was read, already checked by the app: {name, activity_type_id, ..., profile, meetings, events}
  answers jsonb,
  -- Who gets to edit: [{"name", "title", "email", "include"}]
  teachers jsonb not null default '[]'::jsonb check (jsonb_typeof(teachers) = 'array'),
  -- Things for the admin to look at: [{"id", "level", "text", "step", "done"}]
  notices jsonb not null default '[]'::jsonb check (jsonb_typeof(notices) = 'array'),
  problem text check (problem is null or char_length(problem) <= 500),
  attempts integer not null default 0,
  claimed_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (import_id, school_id) references public.directory_imports (id, school_id) on delete cascade,
  foreign key (activity_id, school_id) references public.activities (id, school_id) on delete set null (activity_id)
);
-- Unique, so two open tabs can't add the same list of clubs twice.
create unique index directory_import_items_import on public.directory_import_items (import_id, position);
create index directory_import_items_activity on public.directory_import_items (activity_id);

create trigger touch before update on public.directory_imports for each row execute function private.touch_row();
create trigger touch before update on public.directory_import_items for each row execute function private.touch_row();
create trigger keys before update on public.directory_imports
  for each row execute function private.prevent_key_changes('id', 'school_id', 'created_by', 'reader', 'ai_allowed_at');
create trigger keys before update on public.directory_import_items
  for each row execute function private.prevent_key_changes('id', 'school_id', 'import_id');
create trigger stamp before insert on public.directory_imports for each row execute function private.stamp_created_by();

-- ---------------------------------------------------------------------------------------------
-- Import helpers (private: only called by the functions below)
-- ---------------------------------------------------------------------------------------------
create function private.is_blank(p_value jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select p_value is null
    or p_value in ('null'::jsonb, '[]'::jsonb, '{}'::jsonb)
    or (jsonb_typeof(p_value) = 'string' and btrim(p_value #>> '{}') = '');
$$;

-- Saves an import's answers on an activity's current-year profile.
-- NEW: the draft is empty, so everything is saved.
-- FILL: only answers that are blank. Whatever a teacher typed stays.
-- REPLACE: the document's answers win, but an answer the document doesn't have is left alone.
-- Name, format and categories of an activity that was already on the site are never changed.
create function private.apply_import_answers(p_activity_id uuid, p_answers jsonb, p_mode public.import_item_mode) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.activity_profiles;
  v_old jsonb;
  v_new jsonb := '{}'::jsonb;
  v_given jsonb := coalesce(p_answers -> 'profile', '{}'::jsonb);
  -- Questions that only make sense together are filled in or replaced together, so a teacher's
  -- "No travel" never ends up next to the document's travel notes.
  v_groups constant jsonb := '[
    ["summary"], ["team_format"], ["typical_session"], ["what_we_do"], ["natures"],
    ["join_type", "join_type_other"], ["join_any_time", "join_window_end", "join_window_note"],
    ["experience_level", "experience_notes"], ["max_participants"], ["approx_participants"], ["signup_url"],
    ["weekly_hours_typical", "weekly_hours_max"], ["weekend_commitment"], ["major_events_per_year"], ["seasons"],
    ["sponsors"], ["student_leaders"], ["contact_email"], ["website_url"], ["social_links"],
    ["next_meeting_info"], ["stay_in_touch"],
    ["service_hours", "service_hours_notes"], ["travel", "travel_notes"], ["dues", "dues_notes"]
  ]'::jsonb;
  v_group jsonb;
  v_key text;
  v_document_has boolean;
  v_site_has boolean;
  v_meetings jsonb := coalesce(p_answers -> 'meetings', '[]'::jsonb);
  v_schedule_notes text := nullif(btrim(v_given ->> 'schedule_notes'), '');
  v_old_meetings uuid[];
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
    what_we_do = v_profile.what_we_do, natures = v_profile.natures,
    join_type = v_profile.join_type, join_type_other = v_profile.join_type_other,
    join_any_time = v_profile.join_any_time, join_window_end = v_profile.join_window_end, join_window_note = v_profile.join_window_note,
    experience_level = v_profile.experience_level, experience_notes = v_profile.experience_notes,
    max_participants = v_profile.max_participants, approx_participants = v_profile.approx_participants,
    signup_url = v_profile.signup_url,
    weekly_hours_typical = v_profile.weekly_hours_typical, weekly_hours_max = v_profile.weekly_hours_max,
    weekend_commitment = v_profile.weekend_commitment, major_events_per_year = v_profile.major_events_per_year,
    seasons = v_profile.seasons, schedule_notes = v_profile.schedule_notes,
    sponsors = v_profile.sponsors, student_leaders = v_profile.student_leaders, contact_email = v_profile.contact_email,
    website_url = v_profile.website_url, social_links = v_profile.social_links,
    next_meeting_info = v_profile.next_meeting_info, stay_in_touch = v_profile.stay_in_touch,
    service_hours = v_profile.service_hours, service_hours_notes = v_profile.service_hours_notes,
    travel = v_profile.travel, travel_notes = v_profile.travel_notes,
    dues = v_profile.dues, dues_notes = v_profile.dues_notes,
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

-- Deletes drafts an import made for clubs in the given states. Never one that was published, moved
-- on in review, or given to a teacher.
create function private.delete_import_drafts(p_import_id uuid, p_statuses public.import_item_status[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  delete from public.activities a
  using public.directory_import_items i
  where i.import_id = p_import_id and i.mode = 'NEW' and i.status = any (p_statuses) and a.id = i.activity_id
    and not exists (
      select 1 from public.activity_profiles p
      where p.activity_id = a.id
        and (p.status not in ('SETUP', 'STAFF_ASSIGNED', 'INVITED', 'DRAFT') or p.published_at is not null))
    and not exists (select 1 from public.activity_staff s where s.activity_id = a.id);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- When nothing is left to do: remove skipped drafts and erase the document's text and answers.
create function private.close_finished_import(p_import_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.directory_import_items i
    where i.import_id = p_import_id and i.status in ('WAITING', 'READING', 'READY', 'FAILED')
  ) then
    return;
  end if;
  perform private.delete_import_drafts(p_import_id, array['SKIPPED']::public.import_item_status[]);
  update public.directory_import_items set answers = null, notices = '[]'::jsonb where import_id = p_import_id;
  update public.directory_imports set status = 'DONE', source_text = null where id = p_import_id;
end;
$$;

-- The item, locked, if the caller administers its school.
create function private.import_item_for_admin(p_item_id uuid) returns public.directory_import_items
language plpgsql security definer set search_path = '' as $$
declare
  v_item public.directory_import_items;
begin
  select * into v_item from public.directory_import_items i where i.id = p_item_id for update;
  if not found or not private.is_admin(v_item.school_id) then
    raise exception 'Only an administrator can import activities.' using errcode = '42501';
  end if;
  if v_item.status in ('PUBLISHED', 'HANDED_OVER') then
    raise exception 'This club was already added.' using errcode = '23514';
  end if;
  return v_item;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Import RPCs (admins only)
-- ---------------------------------------------------------------------------------------------
-- Hands out clubs to read. Two open tabs never get the same club; one that was started more than
-- 4 minutes ago and never finished (closed laptop) is handed out again. "attempts" counts how many
-- times in a row that happened, so the app can stop trying a club that never finishes.
create function public.claim_import_items(p_import_id uuid, p_limit integer) returns setof public.directory_import_items
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.directory_imports d where d.id = p_import_id and private.is_admin(d.school_id)) then
    raise exception 'Only an administrator can import activities.' using errcode = '42501';
  end if;
  return query
    update public.directory_import_items i
    set status = 'READING', claimed_at = now(), problem = null,
        attempts = case when i.status = 'READING' then i.attempts + 1 else 1 end
    where i.id in (
      select n.id from public.directory_import_items n
      where n.import_id = p_import_id
        and (n.status = 'WAITING' or (n.status = 'READING' and n.claimed_at < now() - interval '4 minutes'))
      order by n.position
      limit least(greatest(p_limit, 1), 12)
      for update skip locked)
    returning i.*;
end;
$$;

-- Chooses where a club's answers go once it has been read: a new hidden draft (no activity given),
-- or an activity that is already on the site.
create function public.set_import_item_target(p_item_id uuid, p_activity_id uuid default null, p_replace boolean default false)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_item public.directory_import_items := private.import_item_for_admin(p_item_id);
  v_draft uuid;
  v_more uuid[];
begin
  if v_item.answers is null then
    raise exception 'This club has not been read yet.' using errcode = '23514';
  end if;

  if p_activity_id is not null then
    if not exists (select 1 from public.activities a where a.id = p_activity_id and a.school_id = v_item.school_id) then
      raise exception 'Choose an activity at this school.' using errcode = '23514';
    end if;
    -- The draft made for it isn't needed any more.
    if v_item.mode = 'NEW' and v_item.activity_id is not null then
      delete from public.activities a
      where a.id = v_item.activity_id and a.id <> p_activity_id
        and not exists (select 1 from public.activity_profiles p
          where p.activity_id = a.id and (p.status <> 'DRAFT' or p.published_at is not null))
        and not exists (select 1 from public.activity_staff s where s.activity_id = a.id);
    end if;
    update public.directory_import_items
    set activity_id = p_activity_id, status = 'READY', problem = null,
        mode = case when p_replace then 'REPLACE'::public.import_item_mode else 'FILL'::public.import_item_mode end
    where id = p_item_id;
    return p_activity_id;
  end if;

  if v_item.mode = 'NEW' and v_item.activity_id is not null then
    update public.directory_import_items set status = 'READY', problem = null where id = p_item_id;
    return v_item.activity_id;
  end if;

  v_draft := public.create_activity_draft(v_item.school_id, v_item.answers ->> 'name',
    (v_item.answers ->> 'activity_type_id')::uuid, (v_item.answers ->> 'primary_category_id')::uuid);
  if jsonb_typeof(v_item.answers -> 'additional_category_ids') = 'array' then
    select array_agg(value::uuid) into v_more from jsonb_array_elements_text(v_item.answers -> 'additional_category_ids');
    if v_more is not null then
      perform public.set_activity_categories(v_draft, (v_item.answers ->> 'primary_category_id')::uuid, v_more);
    end if;
  end if;
  perform private.apply_import_answers(v_draft, v_item.answers, 'NEW');
  update public.directory_import_items
  set activity_id = v_draft, mode = 'NEW', status = 'READY', problem = null where id = p_item_id;
  return v_draft;
end;
$$;

-- Publishes the chosen clubs, or hands unfinished ones to their teachers as drafts. Each club
-- succeeds or fails on its own, and teachers only get access here.
create function public.finish_import_items(p_import_id uuid, p_item_ids uuid[], p_publish boolean)
returns table (item_id uuid, ok boolean, error_code text, error_message text)
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_year uuid;
  v_item public.directory_import_items;
  v_teacher jsonb;
begin
  select d.school_id into v_school from public.directory_imports d where d.id = p_import_id;
  if v_school is null or not private.is_admin(v_school) then
    raise exception 'Only an administrator can import activities.' using errcode = '42501';
  end if;
  v_year := private.current_academic_year(v_school);

  for v_item in
    select i.* from public.directory_import_items i
    where i.import_id = p_import_id and i.id = any (p_item_ids) and i.status = 'READY' and i.activity_id is not null
    order by i.position
    for update
  loop
    item_id := v_item.id;
    begin
      if v_item.mode <> 'NEW' then
        perform private.apply_import_answers(v_item.activity_id, v_item.answers, v_item.mode);
      end if;

      for v_teacher in select value from jsonb_array_elements(v_item.teachers) loop
        if (v_teacher -> 'include') = 'true'::jsonb and nullif(btrim(v_teacher ->> 'email'), '') is not null then
          perform private.give_edit_access(v_item.activity_id, v_school, v_teacher ->> 'email', v_teacher ->> 'title');
        end if;
      end loop;

      if p_publish then
        -- An activity an administrator took down on purpose stays down. Publishing also counts as
        -- checking the page, but its teachers haven't seen it yet, so imported_at moves along with
        -- last_verified_at and they are still asked to check it.
        update public.activity_profiles p
        set status = case when p.status = 'INACTIVE' then p.status else 'PUBLISHED'::public.profile_status end, imported_at = now()
        where p.activity_id = v_item.activity_id and p.academic_year_id = v_year;
      elsif not exists (select 1 from public.activity_staff s where s.activity_id = v_item.activity_id)
        and not exists (select 1 from public.activity_staff_invites s where s.activity_id = v_item.activity_id) then
        raise exception 'Add a teacher''s email first, so someone can finish this page.' using errcode = '23514';
      end if;

      update public.directory_import_items
      set status = case when p_publish then 'PUBLISHED'::public.import_item_status else 'HANDED_OVER'::public.import_item_status end,
          finished_at = now(), problem = null
      where id = v_item.id;
      ok := true;
      error_code := null;
      error_message := null;
    exception when others then
      -- Everything this club changed is undone; the others are not affected.
      ok := false;
      error_code := sqlstate;
      error_message := sqlerrm;
    end;
    return next;
  end loop;

  perform private.close_finished_import(p_import_id);
end;
$$;

-- Skips clubs that won't be added (their hidden drafts go when the import is done), or brings them back.
create function public.skip_import_items(p_import_id uuid, p_item_ids uuid[], p_skip boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.directory_imports d where d.id = p_import_id and private.is_admin(d.school_id)) then
    raise exception 'Only an administrator can import activities.' using errcode = '42501';
  end if;
  if p_skip then
    update public.directory_import_items i set status = 'SKIPPED'
    where i.import_id = p_import_id and i.id = any (p_item_ids) and i.status in ('READY', 'FAILED');
  else
    -- A club that was never read goes back to waiting.
    update public.directory_import_items i
    set status = case when i.answers is null then 'WAITING'::public.import_item_status else 'READY'::public.import_item_status end
    where i.import_id = p_import_id and i.id = any (p_item_ids) and i.status = 'SKIPPED';
  end if;
  perform private.close_finished_import(p_import_id);
end;
$$;

-- Removes an import and the hidden drafts it made. Published clubs and clubs that teachers already
-- have are kept. Returns how many drafts were removed.
create function public.remove_directory_import(p_import_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if not exists (select 1 from public.directory_imports d where d.id = p_import_id and private.is_admin(d.school_id)) then
    raise exception 'Only an administrator can import activities.' using errcode = '42501';
  end if;
  v_count := private.delete_import_drafts(p_import_id,
    array['WAITING', 'READING', 'READY', 'FAILED', 'SKIPPED']::public.import_item_status[]);
  delete from public.directory_imports where id = p_import_id;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RLS and grants: everything here is for the school's administrators only.
-- ---------------------------------------------------------------------------------------------
alter table public.activity_staff_invites enable row level security;
alter table public.directory_imports enable row level security;
alter table public.directory_import_items enable row level security;

create policy staff_invites_admin_read on public.activity_staff_invites for select to authenticated
  using ((select private.is_admin(school_id)));
create policy staff_invites_admin_delete on public.activity_staff_invites for delete to authenticated
  using ((select private.is_admin(school_id)));

create policy imports_admin_read on public.directory_imports for select to authenticated
  using ((select private.is_admin(school_id)));
create policy imports_admin_insert on public.directory_imports for insert to authenticated
  with check ((select private.is_admin(school_id)));
create policy imports_admin_update on public.directory_imports for update to authenticated
  using ((select private.is_admin(school_id))) with check ((select private.is_admin(school_id)));

create policy import_items_admin_read on public.directory_import_items for select to authenticated
  using ((select private.is_admin(school_id)));
create policy import_items_admin_insert on public.directory_import_items for insert to authenticated
  with check ((select private.is_admin(school_id)));
create policy import_items_admin_update on public.directory_import_items for update to authenticated
  using ((select private.is_admin(school_id))) with check ((select private.is_admin(school_id)));

revoke all on public.activity_staff_invites, public.directory_imports, public.directory_import_items from anon, authenticated;

-- Invites are created by assign_activity_editor(), which first checks for an existing account.
grant select, delete on public.activity_staff_invites to authenticated;

grant select on public.directory_imports to authenticated;
grant insert (school_id, file_name, file_kind, reader, ai_allowed_at, source_text) on public.directory_imports to authenticated;
grant update (status, left_out, usage) on public.directory_imports to authenticated;

-- Where a club's answers go (mode, activity_id) is only changed by the functions above.
grant select on public.directory_import_items to authenticated;
grant insert (import_id, school_id, position, name, line_ranges) on public.directory_import_items to authenticated;
grant update (name, status, answers, teachers, notices, problem) on public.directory_import_items to authenticated;

revoke execute on all functions in schema private from public, anon;
revoke execute on function
  public.assign_activity_editor(uuid, text, text),
  public.claim_import_items(uuid, integer),
  public.set_import_item_target(uuid, uuid, boolean),
  public.finish_import_items(uuid, uuid[], boolean),
  public.skip_import_items(uuid, uuid[], boolean),
  public.remove_directory_import(uuid)
from public, anon;
grant execute on function
  public.assign_activity_editor(uuid, text, text),
  public.claim_import_items(uuid, integer),
  public.set_import_item_target(uuid, uuid, boolean),
  public.finish_import_items(uuid, uuid[], boolean),
  public.skip_import_items(uuid, uuid[], boolean),
  public.remove_directory_import(uuid)
to authenticated;
