-- Milestone 3: structured recurring meetings, dated events, and join windows.
-- See docs/architecture.md section 9 and docs/decisions/003-join-status-is-derived.md.

create type public.recurrence_type as enum ('WEEKLY', 'BIWEEKLY', 'VARIES');
create type public.schedule_precision as enum ('EXACT', 'APPROXIMATE', 'TENTATIVE');
create type public.attendance_requirement as enum ('REQUIRED', 'OPTIONAL', 'VARIES');
create type public.event_type as enum (
  'GAME', 'MEET', 'COMPETITION', 'TOURNAMENT', 'PERFORMANCE', 'CONCERT', 'VOLUNTEER_EVENT',
  'TRYOUT', 'AUDITION', 'APPLICATION_DEADLINE', 'SPECIAL_MEETING', 'CONFERENCE', 'OTHER');
create type public.event_status as enum ('CONFIRMED', 'TENTATIVE', 'CANCELLED');

-- ---------------------------------------------------------------------------------------------
-- Join windows and schedule notes on the profile
-- ---------------------------------------------------------------------------------------------
alter table public.activity_profiles
  add column join_any_time public.answer,
  add column join_after_start public.answer,
  add column join_window_start date,
  add column join_window_end date,
  add column join_window_note text check (join_window_note is null or char_length(join_window_note) <= 1000),
  add column schedule_notes text check (schedule_notes is null or char_length(schedule_notes) <= 2000),
  add constraint profiles_join_window check (
    join_window_start is null or join_window_end is null or join_window_end >= join_window_start);

grant update (join_any_time, join_after_start, join_window_start, join_window_end, join_window_note, schedule_notes)
  on public.activity_profiles to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Recurring meetings (local wall-clock times in the school's timezone)
-- ---------------------------------------------------------------------------------------------
create table public.recurring_meetings (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  activity_id uuid not null,
  profile_id uuid not null,
  title text check (title is null or char_length(btrim(title)) between 1 and 80),
  recurrence_type public.recurrence_type not null default 'WEEKLY',
  weekdays smallint[] not null default '{}',
  start_time time,
  end_time time,
  start_date date,
  end_date date,
  season public.season,
  location text check (location is null or char_length(location) <= 200),
  attendance_requirement public.attendance_requirement not null default 'REQUIRED',
  schedule_precision public.schedule_precision not null default 'EXACT',
  notes text check (notes is null or char_length(notes) <= 1000),
  sort_order integer not null default 0,
  created_by uuid references public.user_profiles (id) on delete set null,
  updated_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (profile_id, activity_id, school_id)
    references public.activity_profiles (id, activity_id, school_id) on delete cascade,
  constraint meetings_weekdays check (weekdays <@ array[1,2,3,4,5,6,7]::smallint[]),
  constraint meetings_times check (start_time is null or end_time is null or end_time > start_time),
  constraint meetings_dates check (start_date is null or end_date is null or end_date >= start_date),
  -- A regular meeting needs days and times; "varies" needs an explanation instead.
  constraint meetings_shape check (
    (recurrence_type <> 'VARIES' and cardinality(weekdays) > 0 and start_time is not null and end_time is not null)
    or (recurrence_type = 'VARIES' and notes is not null and char_length(btrim(notes)) > 0))
);
create index recurring_meetings_profile on public.recurring_meetings (profile_id, sort_order);
create index recurring_meetings_activity on public.recurring_meetings (activity_id);

-- ---------------------------------------------------------------------------------------------
-- Dated events (UTC instants; entered and shown in the school's timezone)
-- ---------------------------------------------------------------------------------------------
create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  activity_id uuid not null,
  profile_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  event_type public.event_type not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  location text check (location is null or char_length(location) <= 200),
  attendance_requirement public.attendance_requirement not null default 'REQUIRED',
  event_status public.event_status not null default 'CONFIRMED',
  description text check (description is null or char_length(description) <= 2000),
  external_url text check (external_url is null or (external_url ~* '^https?://[^\s]+$' and char_length(external_url) <= 500)),
  travel_note text check (travel_note is null or char_length(travel_note) <= 500),
  show_on_calendar boolean not null default true,
  created_by uuid references public.user_profiles (id) on delete set null,
  updated_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (profile_id, activity_id, school_id)
    references public.activity_profiles (id, activity_id, school_id) on delete cascade,
  constraint events_range check (ends_at is null or ends_at > starts_at)
);
create index activity_events_profile on public.activity_events (profile_id, starts_at);
create index activity_events_school_time on public.activity_events (school_id, starts_at);

-- ---------------------------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------------------------
create function private.set_created_by() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.created_by := auth.uid();
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

create trigger touch before update on public.recurring_meetings for each row execute function private.touch_row();
create trigger touch before update on public.activity_events for each row execute function private.touch_row();
create trigger stamp before insert on public.recurring_meetings for each row execute function private.set_created_by();
create trigger stamp before insert on public.activity_events for each row execute function private.set_created_by();
create trigger keys before update on public.recurring_meetings
  for each row execute function private.prevent_key_changes('id', 'school_id', 'activity_id', 'profile_id', 'created_by');
create trigger keys before update on public.activity_events
  for each row execute function private.prevent_key_changes('id', 'school_id', 'activity_id', 'profile_id', 'created_by');

-- A published/submitted profile must keep a schedule: block removing the last meeting unless the
-- profile explains the schedule in schedule_notes.
create function private.guard_last_meeting() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.activity_profiles;
begin
  select * into v_profile from public.activity_profiles where id = old.profile_id;
  if found and v_profile.status in ('SUBMITTED', 'APPROVED', 'PUBLISHED')
     and nullif(btrim(v_profile.schedule_notes), '') is null
     and not exists (select 1 from public.recurring_meetings m where m.profile_id = old.profile_id and m.id <> old.id) then
    raise exception 'Some required information is missing: meeting_schedule'
      using errcode = '23514', hint = 'missing_required_fields';
  end if;
  return old;
end;
$$;
create trigger guard_last before delete on public.recurring_meetings
  for each row execute function private.guard_last_meeting();

-- Bump the profile's updated_at when its schedule or events change ("last updated" for students).
create function private.touch_parent_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.activity_profiles set updated_at = now()
  where id = coalesce(new.profile_id, old.profile_id);
  return null;
end;
$$;
create trigger touch_profile after insert or update or delete on public.recurring_meetings
  for each row execute function private.touch_parent_profile();
create trigger touch_profile after insert or update or delete on public.activity_events
  for each row execute function private.touch_parent_profile();

-- ---------------------------------------------------------------------------------------------
-- Publish requirements now include joining-after-start and a schedule.
-- ---------------------------------------------------------------------------------------------
create or replace function private.profile_missing_fields(p public.activity_profiles) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare
  missing text[] := '{}';
begin
  if not exists (select 1 from public.activity_categories c where c.activity_id = p.activity_id and c.is_primary) then
    missing := array_append(missing, 'primary_category');
  end if;
  if nullif(btrim(p.summary), '') is null then missing := array_append(missing, 'summary'); end if;
  if nullif(btrim(p.description), '') is null then missing := array_append(missing, 'description'); end if;
  if nullif(btrim(p.what_students_do), '') is null then missing := array_append(missing, 'what_students_do'); end if;
  if p.nature is null then missing := array_append(missing, 'nature'); end if;
  if p.join_type is null then missing := array_append(missing, 'join_type'); end if;
  if p.join_after_start is null then missing := array_append(missing, 'join_after_start'); end if;
  if p.experience_level is null then missing := array_append(missing, 'experience_level'); end if;
  if nullif(btrim(p.join_steps), '') is null then missing := array_append(missing, 'join_steps'); end if;
  if p.weekly_hours_typical is null then missing := array_append(missing, 'weekly_hours_typical'); end if;
  if cardinality(p.seasons) = 0 then missing := array_append(missing, 'seasons'); end if;
  if nullif(btrim(p.schedule_notes), '') is null
     and not exists (select 1 from public.recurring_meetings m where m.profile_id = p.id) then
    missing := array_append(missing, 'meeting_schedule');
  end if;
  if nullif(btrim(p.sponsor_names), '') is null then missing := array_append(missing, 'sponsor_names'); end if;
  if nullif(btrim(p.contact_email), '') is null then missing := array_append(missing, 'contact_email'); end if;
  if p.has_fees is null then missing := array_append(missing, 'has_fees'); end if;
  return missing;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------------------------
alter table public.recurring_meetings enable row level security;
alter table public.activity_events enable row level security;

create policy meetings_read on public.recurring_meetings for select to authenticated
  using ((select private.can_view_profile(profile_id)));
create policy meetings_editor_insert on public.recurring_meetings for insert to authenticated
  with check ((select private.can_edit_activity(activity_id)));
create policy meetings_editor_update on public.recurring_meetings for update to authenticated
  using ((select private.can_edit_activity(activity_id))) with check ((select private.can_edit_activity(activity_id)));
create policy meetings_editor_delete on public.recurring_meetings for delete to authenticated
  using ((select private.can_edit_activity(activity_id)));

create policy events_read on public.activity_events for select to authenticated
  using ((select private.can_view_profile(profile_id)));
create policy events_editor_insert on public.activity_events for insert to authenticated
  with check ((select private.can_edit_activity(activity_id)));
create policy events_editor_update on public.activity_events for update to authenticated
  using ((select private.can_edit_activity(activity_id))) with check ((select private.can_edit_activity(activity_id)));
create policy events_editor_delete on public.activity_events for delete to authenticated
  using ((select private.can_edit_activity(activity_id)));

revoke all on public.recurring_meetings, public.activity_events from anon, authenticated;

grant select, delete on public.recurring_meetings to authenticated;
grant insert (school_id, activity_id, profile_id, title, recurrence_type, weekdays, start_time, end_time,
  start_date, end_date, season, location, attendance_requirement, schedule_precision, notes, sort_order)
  on public.recurring_meetings to authenticated;
grant update (title, recurrence_type, weekdays, start_time, end_time, start_date, end_date, season, location,
  attendance_requirement, schedule_precision, notes, sort_order)
  on public.recurring_meetings to authenticated;

grant select, delete on public.activity_events to authenticated;
grant insert (school_id, activity_id, profile_id, title, event_type, starts_at, ends_at, all_day, location,
  attendance_requirement, event_status, description, external_url, travel_note, show_on_calendar)
  on public.activity_events to authenticated;
grant update (title, event_type, starts_at, ends_at, all_day, location, attendance_requirement, event_status,
  description, external_url, travel_note, show_on_calendar)
  on public.activity_events to authenticated;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.profile_missing_fields(public.activity_profiles) to authenticated;
