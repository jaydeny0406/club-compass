-- What the last check of the administrators' tools and the import found (docs/decisions/018-admin-tools.md,
-- 019-new-school-year.md).

-- ---------------------------------------------------------------------------------------------
-- Deleting a club. One rule for the button, for the files of its picture, and for the club itself:
-- before, the files could already be gone when the club was allowed to stay.
-- ---------------------------------------------------------------------------------------------
-- Why a club can't be deleted, or null when it can.
create function public.check_delete_activity(p_activity_id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.activities a where a.id = p_activity_id and private.is_admin(a.school_id)) then
    raise exception 'Only an administrator can delete a club.' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.activity_profiles p
    where p.activity_id = p_activity_id and (p.published_at is not null or p.status = 'PUBLISHED')
  ) then
    return 'Students have seen this club, so it can’t be deleted. You can mark it inactive instead.';
  end if;
  -- One that was already given to its teacher can't be skipped there anymore, so that one can be deleted.
  if exists (
    select 1 from public.directory_import_items i join public.directory_imports d on d.id = i.import_id
    where i.activity_id = p_activity_id and i.mode = 'NEW' and i.status not in ('PUBLISHED', 'HANDED_OVER') and d.status <> 'DONE'
  ) then
    return 'This club comes from an import that isn’t finished. Skip it there instead.';
  end if;
  return null;
end;
$$;

create or replace function public.delete_activity(p_activity_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_problem text;
begin
  -- Nobody can publish it from here on.
  perform 1 from public.activities a where a.id = p_activity_id and private.is_admin(a.school_id) for update;
  perform 1 from public.activity_profiles p where p.activity_id = p_activity_id and private.is_admin(p.school_id) for update;
  v_problem := public.check_delete_activity(p_activity_id);
  if v_problem is not null then
    raise exception '%', v_problem using errcode = '23514';
  end if;
  delete from public.activities where id = p_activity_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Deleting the account of an administrator who left empties "created_by" for the teachers they added.
-- That was refused when one of these teachers had no access anymore. Only a new assignment is checked now.
-- ---------------------------------------------------------------------------------------------
drop trigger guard on public.activity_staff;
create trigger guard before insert or update of activity_id, user_id, school_id on public.activity_staff
  for each row execute function private.guard_activity_staff();
drop trigger guard on public.activity_staff_invites;
create trigger guard before insert or update of activity_id, school_id, email on public.activity_staff_invites
  for each row execute function private.guard_staff_invite();

-- ---------------------------------------------------------------------------------------------
-- Categories and formats that were taken away. A form in another tab can still offer them.
-- ---------------------------------------------------------------------------------------------
create function private.guard_group_choice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_active boolean;
begin
  -- The locks wait for an administrator who is taking it away at this very moment.
  if tg_table_name = 'activities' then
    if tg_op = 'UPDATE' and new.activity_type_id = old.activity_type_id then
      return new;
    end if;
    select t.is_active into v_active from public.activity_types t where t.id = new.activity_type_id for key share;
  else
    select c.is_active into v_active from public.categories c where c.id = new.category_id for key share;
  end if;
  if not v_active then
    raise exception 'This % isn’t used anymore. Refresh the page and choose another one.', tg_argv[0] using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger group_choice before insert or update of activity_type_id on public.activities
  for each row execute function private.guard_group_choice('format');
create trigger group_choice before insert or update of category_id on public.activity_categories
  for each row execute function private.guard_group_choice('category');

-- An import that isn't finished has chosen them already, and may still make a new page with them.
create function private.guard_group_in_import() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.directory_import_items i join public.directory_imports d on d.id = i.import_id
    where i.school_id = new.school_id and i.status not in ('PUBLISHED', 'HANDED_OVER') and d.status <> 'DONE'
      and (i.answers ->> 'activity_type_id' = new.id::text or i.answers ->> 'primary_category_id' = new.id::text
        or i.answers -> 'additional_category_ids' ? new.id::text)
  ) then
    raise exception 'Clubs of an import that isn’t finished use this. Finish the import first.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger in_import before update of is_active on public.categories
  for each row when (old.is_active and not new.is_active) execute function private.guard_group_in_import();
create trigger in_import before update of is_active on public.activity_types
  for each row when (old.is_active and not new.is_active) execute function private.guard_group_in_import();

-- ---------------------------------------------------------------------------------------------
-- A teacher whose access is turned off. They ended up among the teachers who haven't signed in yet, where
-- an invitation can't help them.
-- ---------------------------------------------------------------------------------------------
create or replace function private.give_edit_access(p_activity_id uuid, p_school_id uuid, p_email text, p_title text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_title text := nullif(btrim(left(btrim(coalesce(p_title, '')), 60)), '');
  v_user uuid;
  v_has_access boolean;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter an email address like name@school.org.' using errcode = '23514';
  end if;

  select u.id, m.is_active into v_user, v_has_access
  from auth.users u
  join public.school_memberships m on m.user_id = u.id and m.school_id = p_school_id and m.role in ('STAFF', 'ADMIN')
  where lower(u.email) = v_email and u.email_confirmed_at is not null
  order by m.is_active desc
  limit 1;

  if v_user is not null then
    if not v_has_access then
      raise exception 'The access of % is turned off. Turn it back on first, on the People page.', v_email using errcode = '23514';
    end if;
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

-- ---------------------------------------------------------------------------------------------
-- A corrected address is now also corrected in an import that isn't finished. It brought the old one back:
-- in clubs that were read already, and in the ones that are read from the document's text later.
-- ---------------------------------------------------------------------------------------------
create or replace function public.fix_teacher_email(p_school_id uuid, p_old_email text, p_new_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_new_email text := lower(btrim(coalesce(p_new_email, '')));
  -- The way they are written inside the answers of an import, with their quotation marks.
  v_old_text text := to_jsonb(p_old_email)::text;
  v_new_text text := to_jsonb(v_new_email)::text;
  -- In a document's text it can have capitals. It must not match a part of a longer address.
  v_in_document text := '(?<![\w%+''-]|\w\.)' || regexp_replace(p_old_email, '([^[:alnum:]@])', '\\\1', 'g') || '(?![\w-]|\.\w)';
  v_invite public.activity_staff_invites;
  v_result text;
begin
  if not private.is_admin(p_school_id) then
    raise exception 'Only an administrator can change who edits an activity.' using errcode = '42501';
  end if;
  if v_new_email = p_old_email then
    raise exception 'That is the same address as before.' using errcode = '23514';
  end if;
  for v_invite in
    delete from public.activity_staff_invites i where i.school_id = p_school_id and i.email = p_old_email returning i.*
  loop
    v_result := private.give_edit_access(v_invite.activity_id, p_school_id, v_new_email, v_invite.title);
  end loop;
  if v_result is null then
    raise exception 'This teacher isn’t waiting anymore. Refresh the page.' using errcode = '23514';
  end if;
  delete from public.staff_invitations i where i.school_id = p_school_id and i.email = p_old_email;

  update public.activity_profiles p
  set sponsors = (
    select jsonb_agg(
      case when lower(s.person ->> 'email') = p_old_email then jsonb_set(s.person, '{email}', to_jsonb(v_new_email)) else s.person end
      order by s.position)
    from jsonb_array_elements(p.sponsors) with ordinality as s (person, position))
  where p.school_id = p_school_id
    and p.academic_year_id = private.current_academic_year(p_school_id)
    and exists (select 1 from jsonb_array_elements(p.sponsors) as s (person) where lower(s.person ->> 'email') = p_old_email);

  update public.directory_import_items i
  set teachers = replace(i.teachers::text, v_old_text, v_new_text)::jsonb, answers = replace(i.answers::text, v_old_text, v_new_text)::jsonb
  from public.directory_imports d
  where d.id = i.import_id and d.status <> 'DONE' and i.school_id = p_school_id
    and (strpos(i.teachers::text, v_old_text) > 0 or strpos(i.answers::text, v_old_text) > 0);
  update public.directory_imports d
  set source_text = regexp_replace(d.source_text, v_in_document, replace(v_new_email, '\', '\\'), 'gi')
  where d.school_id = p_school_id and d.status <> 'DONE' and d.source_text ~* v_in_document;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Publishing an import. New: a page that gets its days and times from the document isn't "last school
-- year's information" anymore. Its teachers are still asked to check it.
-- ---------------------------------------------------------------------------------------------
create or replace function public.finish_import_items(p_import_id uuid, p_item_ids uuid[], p_publish boolean)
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
      if v_item.mode = 'REPLACE'
        and not (private.is_blank(v_item.answers -> 'meetings') and private.is_blank(v_item.answers #> '{profile,schedule_notes}')) then
        update public.activity_profiles p set carried_over_at = null
        where p.activity_id = v_item.activity_id and p.academic_year_id = v_year and p.carried_over_at is not null;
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

-- ---------------------------------------------------------------------------------------------
-- Starting a school year. New: only the events of students are deleted. Teachers and administrators have a
-- calendar too since the same day, and nobody told them that theirs would be cleaned up.
-- ---------------------------------------------------------------------------------------------
create or replace function public.start_school_year(p_school_id uuid, p_first_day date, p_last_day date) returns integer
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
  using public.school_memberships m
  where e.school_id = p_school_id
    and m.school_id = e.school_id and m.user_id = e.user_id and m.role = 'STUDENT'
    and case when cardinality(e.weekdays) = 0 then e.start_date else e.end_date end < v_today;

  perform private.write_log(p_school_id, null, 'SCHOOL_YEAR', v_name);
  return v_count;
end;
$$;

revoke execute on function
  public.check_delete_activity(uuid), private.guard_group_choice(), private.guard_group_in_import()
from public, anon, authenticated;
grant execute on function public.check_delete_activity(uuid) to authenticated;
