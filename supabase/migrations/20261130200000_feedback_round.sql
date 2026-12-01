-- Product feedback (2026-11-30). See docs/decisions/010-feedback-2026-11-30.md.
-- * New category list (no sports) and a new "Activity Format" list (no Sport or Honor Society).
-- * Removed questions: short name, full description, what students do, lightest-week hours, work
--   outside meetings, evening commitment, joining after the year starts, grades, other and course
--   requirements, join steps, how to ask questions, and the sign-up window's opening date.
-- * The summary can be up to 200 words (it was 200 characters).
-- * Sponsors and student leaders are lists of people ({name, title}) instead of free text.
-- * A student's saved list is called "Saved Activities".

-- ---------------------------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------------------------
create temporary table feedback_category_map (old_code text primary key, new_code text not null);
insert into feedback_category_map values
  ('VISUAL_ARTS', 'ARTS'),
  ('PERFORMING_ARTS', 'ARTS'),
  ('WRITING_MEDIA', 'HUMANITIES'),
  ('CULTURE', 'LANGUAGE_CULTURE'),
  ('SERVICE', 'SERVICE_LEADERSHIP'),
  ('CIVICS', 'SERVICE_LEADERSHIP'),
  ('HEALTH', 'MEDICAL'),
  ('ACADEMIC_COMPETITION', 'MISCELLANEOUS'),
  ('ATHLETICS', 'MISCELLANEOUS'),
  ('OTHER', 'MISCELLANEOUS');

-- Every school gets the new list. STEM, BUSINESS and RECREATION keep their codes (and links).
insert into public.categories (school_id, code, name, color_key, sort_order)
select s.id, w.code, w.name, w.color_key, w.sort_order
from public.schools s
cross join (values
  ('STEM', 'STEM', 'stem', 10),
  ('ARTS', 'Visual / Performing / Musical Arts', 'arts', 20),
  ('HUMANITIES', 'Humanities', 'writing', 30),
  ('BUSINESS', 'Business', 'business', 40),
  ('LANGUAGE_CULTURE', 'Language / Culture', 'culture', 50),
  ('RECREATION', 'Recreation', 'recreation', 60),
  ('MEDICAL', 'Medical', 'health', 70),
  ('SERVICE_LEADERSHIP', 'Community Service / Leadership', 'service', 80),
  ('MISCELLANEOUS', 'Miscellaneous', 'other', 999)
) as w (code, name, color_key, sort_order)
on conflict (school_id, code) do update
  set name = excluded.name, color_key = excluded.color_key, sort_order = excluded.sort_order, is_active = true;

-- Move activities from old categories to their new ones. Two old categories can merge into one
-- (Visual Arts + Performing Arts), so links are grouped and keep "primary" if either was primary.
create temporary table feedback_moved_links as
select ac.activity_id, nc.id as category_id, ac.school_id, bool_or(ac.is_primary) as is_primary
from public.activity_categories ac
join public.categories oc on oc.id = ac.category_id
join feedback_category_map m on m.old_code = oc.code
join public.categories nc on nc.school_id = oc.school_id and nc.code = m.new_code
group by ac.activity_id, nc.id, ac.school_id;

delete from public.activity_categories ac
using public.categories c, feedback_category_map m
where c.id = ac.category_id and c.code = m.old_code;

insert into public.activity_categories (activity_id, category_id, school_id, is_primary)
select activity_id, category_id, school_id, is_primary from feedback_moved_links
on conflict (activity_id, category_id) do update
  set is_primary = public.activity_categories.is_primary or excluded.is_primary;

delete from public.categories c using feedback_category_map m where c.code = m.old_code;

drop table feedback_moved_links;
drop table feedback_category_map;

-- ---------------------------------------------------------------------------------------------
-- Activity formats (stored as activity_types; shown to people as "Activity Format")
-- ---------------------------------------------------------------------------------------------
insert into public.activity_types (school_id, code, name, sort_order)
select s.id, w.code, w.name, w.sort_order
from public.schools s
cross join (values
  ('CLUB', 'Club', 10),
  ('ACADEMIC_TEAM', 'Academic Team', 20),
  ('COMPETITION_TEAM', 'Competition Team', 30),
  ('PERFORMING_ARTS', 'Performing Arts', 40),
  ('PUBLICATION_MEDIA', 'Publication / Media', 50),
  ('SERVICE_ORGANIZATION', 'Service Organization', 60),
  ('STUDENT_GOVERNMENT', 'Student Government', 70),
  ('RECREATION', 'Recreation', 80),
  ('OTHER', 'Other', 999)
) as w (code, name, sort_order)
on conflict (school_id, code) do update
  set name = excluded.name, sort_order = excluded.sort_order, is_active = true;

update public.activities a
set activity_type_id = nt.id
from public.activity_types ot, public.activity_types nt
where ot.id = a.activity_type_id
  and ot.code in ('SPORT', 'HONOR_SOCIETY')
  and nt.school_id = ot.school_id
  and nt.code = case ot.code when 'SPORT' then 'OTHER' else 'SERVICE_ORGANIZATION' end;

delete from public.activity_types where code in ('SPORT', 'HONOR_SOCIETY');

-- Defaults for schools created from now on.
create or replace function private.seed_school_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.activity_types (school_id, code, name, sort_order) values
    (new.id, 'CLUB', 'Club', 10),
    (new.id, 'ACADEMIC_TEAM', 'Academic Team', 20),
    (new.id, 'COMPETITION_TEAM', 'Competition Team', 30),
    (new.id, 'PERFORMING_ARTS', 'Performing Arts', 40),
    (new.id, 'PUBLICATION_MEDIA', 'Publication / Media', 50),
    (new.id, 'SERVICE_ORGANIZATION', 'Service Organization', 60),
    (new.id, 'STUDENT_GOVERNMENT', 'Student Government', 70),
    (new.id, 'RECREATION', 'Recreation', 80),
    (new.id, 'OTHER', 'Other', 999);

  insert into public.categories (school_id, code, name, color_key, sort_order) values
    (new.id, 'STEM', 'STEM', 'stem', 10),
    (new.id, 'ARTS', 'Visual / Performing / Musical Arts', 'arts', 20),
    (new.id, 'HUMANITIES', 'Humanities', 'writing', 30),
    (new.id, 'BUSINESS', 'Business', 'business', 40),
    (new.id, 'LANGUAGE_CULTURE', 'Language / Culture', 'culture', 50),
    (new.id, 'RECREATION', 'Recreation', 'recreation', 60),
    (new.id, 'MEDICAL', 'Medical', 'health', 70),
    (new.id, 'SERVICE_LEADERSHIP', 'Community Service / Leadership', 'service', 80),
    (new.id, 'MISCELLANEOUS', 'Miscellaneous', 'other', 999);
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Removed questions
-- ---------------------------------------------------------------------------------------------
-- The create RPC took an optional short name; replace it with a version without one.
drop function public.create_activity_draft(uuid, text, uuid, uuid, text);

create function public.create_activity_draft(
  p_school_id uuid,
  p_name text,
  p_activity_type_id uuid,
  p_primary_category_id uuid
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean;
  v_allowed boolean;
  v_year uuid;
  v_base text;
  v_slug text;
  v_n integer := 1;
  v_activity uuid;
begin
  if v_uid is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  v_admin := private.is_admin(p_school_id);
  select s.staff_can_create_activities into v_allowed from public.schools s where s.id = p_school_id;
  if not (v_admin or (coalesce(v_allowed, false) and private.is_staff_or_admin(p_school_id))) then
    raise exception 'You are not allowed to create activities at this school.' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) < 2 then
    raise exception 'Enter the activity name.' using errcode = '23514';
  end if;

  v_year := private.current_academic_year(p_school_id);
  if v_year is null then
    raise exception 'This school has no current academic year yet. Ask an administrator to set one.' using errcode = '23514';
  end if;

  v_base := left(private.slugify(p_name), 70);
  v_slug := v_base;
  while exists (select 1 from public.activities where school_id = p_school_id and slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  insert into public.activities (school_id, slug, name, activity_type_id, created_by, updated_by)
  values (p_school_id, v_slug, btrim(p_name), p_activity_type_id, v_uid, v_uid)
  returning id into v_activity;

  insert into public.activity_categories (activity_id, category_id, school_id, is_primary)
  values (v_activity, p_primary_category_id, p_school_id, true);

  insert into public.activity_profiles (school_id, activity_id, academic_year_id, status, created_by, updated_by)
  values (p_school_id, v_activity, v_year, 'DRAFT', v_uid, v_uid);

  if not v_admin then
    insert into public.activity_staff (activity_id, user_id, school_id, title, created_by)
    values (v_activity, v_uid, p_school_id, 'Maintainer', v_uid);
  end if;

  return v_activity;
end;
$$;

revoke execute on function public.create_activity_draft(uuid, text, uuid, uuid) from public, anon;
grant execute on function public.create_activity_draft(uuid, text, uuid, uuid) to authenticated;

alter table public.activities drop column short_name;

-- Constraints that mention removed columns are replaced explicitly.
alter table public.activity_profiles
  drop constraint profiles_hours_order,
  drop constraint profiles_grades,
  drop constraint profiles_join_window;

alter table public.activity_profiles
  drop column description,
  drop column what_students_do,
  drop column weekly_hours_min,
  drop column outside_work,
  drop column evening_commitment,
  drop column join_after_start,
  drop column grade_levels,
  drop column prerequisites,
  drop column course_prerequisites,
  drop column join_steps,
  drop column question_instructions,
  drop column join_window_start;

alter table public.activity_profiles add constraint profiles_hours_order check (
  weekly_hours_typical is null or weekly_hours_max is null or weekly_hours_typical <= weekly_hours_max);

-- ---------------------------------------------------------------------------------------------
-- Summary: up to 200 words (whitespace-separated), mirrored in src/lib/validation/activity.ts.
-- ---------------------------------------------------------------------------------------------
alter table public.activity_profiles drop constraint activity_profiles_summary_check;
alter table public.activity_profiles add constraint profiles_summary_length check (
  summary is null or (
    char_length(summary) <= 2500
    and array_length(regexp_split_to_array(regexp_replace(summary, '^\s+|\s+$', '', 'g'), '\s+'), 1) <= 200));

-- ---------------------------------------------------------------------------------------------
-- Sponsors and student leaders: [{"name": "Ms. Patel", "title": "Sponsor"}, ...]
-- ---------------------------------------------------------------------------------------------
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
    -- Only "name" (required) and "title" (optional) are allowed.
    if (v_person - 'name' - 'title') <> '{}'::jsonb then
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
  end loop;
  return true;
end;
$$;

-- CHECK constraints run with the caller's rights, so signed-in editors need to execute it.
grant execute on function private.valid_people(jsonb, integer) to authenticated;

alter table public.activity_profiles rename column student_leaders to student_leaders_text;
alter table public.activity_profiles
  add column sponsors jsonb not null default '[]'::jsonb,
  add column student_leaders jsonb not null default '[]'::jsonb;

-- Old free text becomes one person per comma-, semicolon- or line-separated name.
update public.activity_profiles p
set sponsors = coalesce((
  select jsonb_agg(jsonb_build_object('name', left(btrim(part), 100), 'title', null) order by n)
  from regexp_split_to_table(p.sponsor_names, '\s*[,;\n]\s*') with ordinality as t (part, n)
  where btrim(part) <> '' and n <= 10), '[]'::jsonb)
where p.sponsor_names is not null;

update public.activity_profiles p
set student_leaders = coalesce((
  select jsonb_agg(jsonb_build_object('name', left(btrim(part), 100), 'title', null) order by n)
  from regexp_split_to_table(p.student_leaders_text, '\s*[;\n]\s*') with ordinality as t (part, n)
  where btrim(part) <> '' and n <= 20), '[]'::jsonb)
where p.student_leaders_text is not null;

alter table public.activity_profiles
  drop column sponsor_names,
  drop column student_leaders_text,
  add constraint profiles_sponsors check (private.valid_people(sponsors, 10)),
  add constraint profiles_student_leaders check (private.valid_people(student_leaders, 20));

grant update (sponsors, student_leaders) on public.activity_profiles to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Saved Activities
-- ---------------------------------------------------------------------------------------------
alter table public.student_plans alter column name set default 'Saved Activities';
update public.student_plans set name = 'Saved Activities' where is_default and name = 'My Plan';

revoke execute on all functions in schema private from public, anon;
