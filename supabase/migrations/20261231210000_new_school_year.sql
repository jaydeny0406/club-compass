-- Starting a new school year (docs/decisions/019-new-school-year.md). Every club page comes along, marked
-- as not checked yet, so that Explore is never empty. What students sent and wrote last year is deleted.

-- When this page was copied from the school year before. Until someone checks it, last_verified_at is empty.
alter table public.activity_profiles add column carried_over_at timestamptz;

-- Signed-in people can't fill in the new column, so this only opens the door for start_school_year().
create or replace function private.guard_profile_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and new.carried_over_at is null
     and new.status not in ('SETUP', 'STAFF_ASSIGNED', 'INVITED', 'DRAFT') then
    raise exception 'New activity profiles start as drafts.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function private.touch_parent_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_people constant text[] := array['created_by', 'updated_by'];
begin
  if tg_op = 'UPDATE' and to_jsonb(new) - v_people = to_jsonb(old) - v_people then
    return null;
  end if;
  -- The two functions below move the dates of every club. That is no change to a page.
  if current_setting('club_compass.moving_dates', true) = 'on' then
    return null;
  end if;
  update public.activity_profiles set updated_at = now() where id = coalesce(new.profile_id, old.profile_id);
  return null;
end;
$$;

create function private.school_year_name(p_first_day date, p_last_day date) returns text
language sql immutable set search_path = '' as $$
  select case when extract(year from p_first_day) = extract(year from p_last_day) then to_char(p_first_day, 'YYYY')
    else to_char(p_first_day, 'YYYY') || '-' || to_char(p_last_day, 'YYYY') end;
$$;

create function private.check_school_year_dates(p_first_day date, p_last_day date) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_first_day is null or p_last_day is null then
    raise exception 'Enter the first and the last day of school.' using errcode = '23514';
  elsif p_last_day <= p_first_day then
    raise exception 'The last day of school has to be after the first day.' using errcode = '23514';
  elsif p_last_day - p_first_day > 400 then
    raise exception 'That is longer than a school year. Check the year of both dates.' using errcode = '23514';
  end if;
end;
$$;

-- The dates of the current school year. Its name follows them.
create function public.change_school_year(p_school_id uuid, p_first_day date, p_last_day date) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_year public.academic_years;
  v_name text := private.school_year_name(p_first_day, p_last_day);
begin
  if not private.is_admin(p_school_id) then
    raise exception 'Only an administrator can change the school year.' using errcode = '42501';
  end if;
  perform private.check_school_year_dates(p_first_day, p_last_day);
  select * into v_year from public.academic_years y where y.school_id = p_school_id and y.is_current for update;
  if not found then
    raise exception 'There is no school year yet.' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.academic_years y
    where y.school_id = p_school_id and y.id <> v_year.id and y.start_date < v_year.start_date and y.end_date >= p_first_day
  ) then
    raise exception 'The first day has to be after the last day of the school year before.' using errcode = '23514';
  end if;
  if exists (select 1 from public.academic_years y where y.school_id = p_school_id and y.id <> v_year.id and y.label = v_name) then
    raise exception 'There is already a school year %. Check the year of both dates.', v_name using errcode = '23514';
  end if;
  update public.academic_years set start_date = p_first_day, end_date = p_last_day, label = v_name where id = v_year.id;

  -- Meetings that begin on the first day of school, or go on until the last one, still do.
  perform set_config('club_compass.moving_dates', 'on', true);
  update public.recurring_meetings m
  set start_date = d.first_day, end_date = d.last_day
  from public.activity_profiles p, public.recurring_meetings old
  cross join lateral (
    select
      case when old.start_date = v_year.start_date then p_first_day else old.start_date end as first_day,
      case when old.end_date = v_year.end_date then p_last_day else old.end_date end as last_day
  ) as d
  where old.id = m.id and p.id = m.profile_id and p.academic_year_id = v_year.id
    and (d.first_day, d.last_day) is distinct from (m.start_date, m.end_date)
    and (d.first_day <= d.last_day or d.first_day is null or d.last_day is null);
  perform set_config('club_compass.moving_dates', 'off', true);
  return v_name;
end;
$$;

-- Returns how many clubs came along.
create function public.start_school_year(p_school_id uuid, p_first_day date, p_last_day date) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := private.school_year_name(p_first_day, p_last_day);
  v_today date;
  v_old public.academic_years;
  v_new uuid;
  -- Whole weeks from one first day of school to the other, so that a date keeps its day of the week.
  v_shift integer;
  v_count integer := 0;
begin
  if not private.is_admin(p_school_id) then
    raise exception 'Only an administrator can start a school year.' using errcode = '42501';
  end if;
  perform private.check_school_year_dates(p_first_day, p_last_day);
  -- One at a time.
  select (now() at time zone s.timezone)::date into v_today from public.schools s where s.id = p_school_id for update;
  select * into v_old from public.academic_years y where y.school_id = p_school_id and y.is_current;
  if p_last_day < v_today then
    raise exception 'That school year is over already. Check the year of both dates.' using errcode = '23514';
  end if;
  if v_old.id is not null then
    if v_today <= v_old.end_date then
      raise exception 'The school year % isn’t over yet. Its last day is %.',
        v_old.label, to_char(v_old.end_date, 'FMMonth FMDD, YYYY') using errcode = '23514';
    end if;
    if p_first_day <= v_old.end_date then
      raise exception 'The first day has to be after %, the last day of %.',
        to_char(v_old.end_date, 'FMMonth FMDD, YYYY'), v_old.label using errcode = '23514';
    end if;
    if exists (select 1 from public.directory_imports d where d.school_id = p_school_id and d.status <> 'DONE') then
      raise exception 'An import of clubs isn’t finished yet. Finish it first.' using errcode = '23514';
    end if;
  end if;

  insert into public.academic_years as y (school_id, label, start_date, end_date)
  values (p_school_id, v_name, p_first_day, p_last_day)
  -- A year that was prepared before, and never used.
  on conflict (school_id, label) do update set start_date = excluded.start_date, end_date = excluded.end_date
    where y.start_date > coalesce(v_old.end_date, '-infinity')
  returning y.id into v_new;
  if v_new is null then
    raise exception 'There was already a school year %. Check the year of both dates.', v_name using errcode = '23514';
  end if;

  if v_old.id is not null then
    v_shift := round((p_first_day - v_old.start_date) / 7.0)::integer * 7;

    -- Everything on the page, also what later versions of the site add to it, except what is only true for one year.
    insert into public.activity_profiles
    select n.*
    from public.activity_profiles p
    join public.activities a on a.id = p.activity_id and not a.is_retired
    cross join lateral jsonb_populate_record(p, jsonb_build_object(
      'id', gen_random_uuid(),
      'academic_year_id', v_new,
      'carried_over_at', now(),
      'last_verified_at', null,
      'imported_at', null,
      'published_at', case when p.status = 'PUBLISHED' then now() end,
      'student_leaders', '[]'::jsonb,
      'join_window_end', null,
      'created_at', now()
    )) as n
    where p.academic_year_id = v_old.id
    on conflict (activity_id, academic_year_id) do nothing;
    get diagnostics v_count = row_count;

    perform set_config('club_compass.moving_dates', 'on', true);
    insert into public.recurring_meetings
    select n.*
    from public.recurring_meetings m
    join public.activity_profiles before on before.id = m.profile_id and before.academic_year_id = v_old.id
    join public.activity_profiles after
      on after.activity_id = m.activity_id and after.academic_year_id = v_new and after.carried_over_at = now()
    cross join lateral (
      select
        -- Which week an "every other week" club starts with is new every year.
        case when m.start_date is null or m.recurrence_type = 'BIWEEKLY' then null
             when m.start_date <= v_old.start_date then p_first_day
             else least(greatest(m.start_date + v_shift, p_first_day), p_last_day) end as first_day,
        case when m.end_date is null then null
             when m.end_date >= v_old.end_date then p_last_day
             else least(greatest(m.end_date + v_shift, p_first_day), p_last_day) end as last_day
    ) as d
    cross join lateral jsonb_populate_record(m, jsonb_build_object(
      'id', gen_random_uuid(), 'profile_id', after.id, 'start_date', d.first_day, 'end_date', d.last_day)) as n;
    perform set_config('club_compass.moving_dates', 'off', true);

    update public.academic_years set is_current = false where id = v_old.id;
  end if;
  update public.academic_years set is_current = true where id = v_new;

  -- Names, grades and student IDs from "I'm interested", and events of students that are over.
  delete from public.activity_interests i where i.school_id = p_school_id;
  delete from public.personal_events e
  where e.school_id = p_school_id
    and case when cardinality(e.weekdays) = 0 then e.start_date else e.end_date end < v_today;

  perform private.write_log(p_school_id, null, 'SCHOOL_YEAR', v_name);
  return v_count;
end;
$$;

-- Only through the two functions.
drop policy academic_years_admin_insert on public.academic_years;
drop policy academic_years_admin_update on public.academic_years;
revoke insert, update, delete on public.academic_years from authenticated;

revoke execute on function
  private.school_year_name(date, date), private.check_school_year_dates(date, date),
  public.change_school_year(uuid, date, date), public.start_school_year(uuid, date, date)
from public, anon, authenticated;
grant execute on function public.change_school_year(uuid, date, date), public.start_school_year(uuid, date, date) to authenticated;
