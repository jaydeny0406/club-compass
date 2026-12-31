-- Milestone 6: every student's own week calendar, the school's hours, and its days off
-- (docs/decisions/016-calendar.md).
-- What a student enters is private: only that student can read or change it. There is no policy for
-- staff, administrators or other students, on purpose.

create type public.personal_event_kind as enum ('CLUB', 'SPORT', 'RECREATION', 'WORK', 'VOLUNTEERING', 'FAMILY', 'OTHER');

-- ---------------------------------------------------------------------------------------------
-- A student's own events, once or every week. Times are local wall-clock times at the school.
-- ---------------------------------------------------------------------------------------------
create table public.personal_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  user_id uuid not null references public.user_profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80 and title !~ '[[:cntrl:]]'),
  kind public.personal_event_kind not null,
  start_time time not null,
  -- 00:00 is midnight at the end of the day.
  end_time time not null,
  -- The day of the event, or the first day when it repeats.
  start_date date not null,
  -- ISO weekdays (1 = Monday) of an event that repeats every week. Empty when it happens once.
  weekdays smallint[] not null default '{}',
  -- The last day of an event that repeats. Empty when it just goes on.
  end_date date,
  -- Days taken out of an event that repeats ("only this day").
  skipped_dates date[] not null default '{}',
  location text check (location is null or (char_length(btrim(location)) between 1 and 120 and location !~ '[[:cntrl:]]')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint personal_events_times check (
    start_time < time '24:00' and end_time < time '24:00' and (end_time > start_time or end_time = time '00:00')),
  constraint personal_events_five_minute_steps check (
    extract(epoch from start_time) % 300 = 0 and extract(epoch from end_time) % 300 = 0),
  constraint personal_events_dates check (
    start_date between date '2020-01-01' and date '2099-12-31'
    and (end_date is null or end_date between start_date and date '2099-12-31')),
  constraint personal_events_weekdays check (weekdays <@ array[1,2,3,4,5,6,7]::smallint[] and cardinality(weekdays) <= 7),
  constraint personal_events_once check (
    cardinality(weekdays) > 0 or (end_date is null and cardinality(skipped_dates) = 0)),
  constraint personal_events_skipped check (cardinality(skipped_dates) <= 1000)
);
create index personal_events_user on public.personal_events (user_id, school_id);

create trigger touch before update on public.personal_events for each row execute function private.touch_row();
create trigger keys before update on public.personal_events
  for each row execute function private.prevent_key_changes('id', 'school_id', 'user_id');

-- The site loads all of a student's events at once, so their number needs an end.
create function private.guard_personal_event_count() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.personal_events e where e.user_id = new.user_id and e.school_id = new.school_id) >= 1000 then
    raise exception 'Your calendar is full. Delete some old events first.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger event_count before insert on public.personal_events
  for each row execute function private.guard_personal_event_count();

-- ---------------------------------------------------------------------------------------------
-- What a student switched off on their calendar.
-- ---------------------------------------------------------------------------------------------
create table public.calendar_settings (
  school_id uuid not null references public.schools (id) on delete cascade,
  user_id uuid not null references public.user_profiles (id) on delete cascade,
  show_school boolean not null default true,
  hidden_activity_ids uuid[] not null default '{}' check (cardinality(hidden_activity_ids) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (school_id, user_id)
);
create trigger touch before update on public.calendar_settings for each row execute function private.touch_row();
create trigger keys before update on public.calendar_settings
  for each row execute function private.prevent_key_changes('school_id', 'user_id');

-- ---------------------------------------------------------------------------------------------
-- The school's hours. A weekday without a row has no school. Every member sees them, because they
-- fill in the calendars; only administrators change them.
-- ---------------------------------------------------------------------------------------------
create table public.school_hours (
  school_id uuid not null references public.schools (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 5),
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (school_id, weekday),
  constraint school_hours_times check (end_time > start_time),
  constraint school_hours_five_minute_steps check (
    extract(epoch from start_time) % 300 = 0 and extract(epoch from end_time) % 300 = 0)
);
create trigger touch before update on public.school_hours for each row execute function private.touch_row();
create trigger keys before update on public.school_hours
  for each row execute function private.prevent_key_changes('school_id', 'weekday');

-- Days without school. Regular club meetings don't take place on them either.
create table public.school_days_off (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60 and name !~ '[[:cntrl:]]'),
  first_date date not null,
  last_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint school_days_off_dates check (
    first_date between date '2020-01-01' and date '2099-12-31' and last_date between first_date and first_date + 366)
);
create index school_days_off_school on public.school_days_off (school_id, first_date);
create trigger touch before update on public.school_days_off for each row execute function private.touch_row();
create trigger keys before update on public.school_days_off
  for each row execute function private.prevent_key_changes('id', 'school_id');

-- ---------------------------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------------------------
alter table public.personal_events enable row level security;
alter table public.calendar_settings enable row level security;
alter table public.school_hours enable row level security;
alter table public.school_days_off enable row level security;

create policy personal_events_owner_read on public.personal_events for select to authenticated
  using (user_id = (select auth.uid()) and (select private.has_role(school_id, array['STUDENT']::public.app_role[])));
create policy personal_events_owner_insert on public.personal_events for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.has_role(school_id, array['STUDENT']::public.app_role[])));
create policy personal_events_owner_update on public.personal_events for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select private.has_role(school_id, array['STUDENT']::public.app_role[])));
create policy personal_events_owner_delete on public.personal_events for delete to authenticated
  using (user_id = (select auth.uid()));

create policy calendar_settings_owner_read on public.calendar_settings for select to authenticated
  using (user_id = (select auth.uid()) and (select private.has_role(school_id, array['STUDENT']::public.app_role[])));
create policy calendar_settings_owner_insert on public.calendar_settings for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.has_role(school_id, array['STUDENT']::public.app_role[])));
create policy calendar_settings_owner_update on public.calendar_settings for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select private.has_role(school_id, array['STUDENT']::public.app_role[])));

create policy school_hours_read on public.school_hours for select to authenticated
  using ((select private.is_member(school_id)));
create policy school_hours_admin_insert on public.school_hours for insert to authenticated
  with check ((select private.is_admin(school_id)));
create policy school_hours_admin_update on public.school_hours for update to authenticated
  using ((select private.is_admin(school_id))) with check ((select private.is_admin(school_id)));
create policy school_hours_admin_delete on public.school_hours for delete to authenticated
  using ((select private.is_admin(school_id)));

create policy school_days_off_read on public.school_days_off for select to authenticated
  using ((select private.is_member(school_id)));
create policy school_days_off_admin_insert on public.school_days_off for insert to authenticated
  with check ((select private.is_admin(school_id)));
create policy school_days_off_admin_update on public.school_days_off for update to authenticated
  using ((select private.is_admin(school_id))) with check ((select private.is_admin(school_id)));
create policy school_days_off_admin_delete on public.school_days_off for delete to authenticated
  using ((select private.is_admin(school_id)));

revoke all on public.personal_events, public.calendar_settings, public.school_hours, public.school_days_off from anon, authenticated;
grant select, insert, delete on public.personal_events to authenticated;
grant update (title, kind, start_time, end_time, start_date, weekdays, end_date, skipped_dates, location)
  on public.personal_events to authenticated;
grant select, insert, update on public.calendar_settings to authenticated;
grant select, insert, update, delete on public.school_hours to authenticated;
grant select, insert, delete on public.school_days_off to authenticated;
grant update (name, first_date, last_date) on public.school_days_off to authenticated;

-- ---------------------------------------------------------------------------------------------
-- "Only this day": one day of an event that repeats is taken out, or replaced by an event of its
-- own. Both run with the caller's rights (SECURITY INVOKER), so the policies above apply.
-- ---------------------------------------------------------------------------------------------
create function public.skip_event_day(p_event_id uuid, p_day date) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_event public.personal_events;
begin
  select * into v_event from public.personal_events e where e.id = p_event_id for update;
  if v_event.id is null
     or not (extract(isodow from p_day)::smallint = any (v_event.weekdays))
     or p_day < v_event.start_date or p_day > coalesce(v_event.end_date, p_day)
     or p_day = any (v_event.skipped_dates) then
    raise exception 'That event isn''t on that day anymore.' using errcode = 'P0001';
  end if;

  -- An event whose last day was taken out would stay behind without ever showing up again.
  if v_event.end_date is not null and not exists (
    select 1 from generate_series(v_event.start_date, v_event.end_date, interval '1 day') as d (day)
    where extract(isodow from d.day)::smallint = any (v_event.weekdays)
      and d.day::date <> p_day and not (d.day::date = any (v_event.skipped_dates))
  ) then
    delete from public.personal_events where id = p_event_id;
  else
    update public.personal_events set skipped_dates = skipped_dates || p_day where id = p_event_id;
  end if;
end;
$$;

create function public.change_event_day(
  p_event_id uuid,
  p_day date,
  p_title text,
  p_kind public.personal_event_kind,
  p_date date,
  p_start_time time,
  p_end_time time,
  p_location text
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_school uuid;
  v_id uuid;
begin
  select e.school_id into v_school from public.personal_events e where e.id = p_event_id;
  perform public.skip_event_day(p_event_id, p_day);
  insert into public.personal_events (school_id, user_id, title, kind, start_date, start_time, end_time, location)
  values (v_school, auth.uid(), p_title, p_kind, p_date, p_start_time, p_end_time, nullif(p_location, ''))
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function private.guard_personal_event_count() from public, anon, authenticated;
revoke execute on function public.skip_event_day(uuid, date) from public, anon;
revoke execute on function public.change_event_day(uuid, date, text, public.personal_event_kind, date, time, time, text) from public, anon;
grant execute on function public.skip_event_day(uuid, date) to authenticated;
grant execute on function public.change_event_day(uuid, date, text, public.personal_event_kind, date, time, time, text) to authenticated;
