-- Milestone 2: activity profiles (staff questionnaire), categories, lifecycle/status guard,
-- publish requirements, and the staff "create draft" RPC. See docs/architecture.md sections 5 and 8.

create type public.profile_status as enum (
  'SETUP', 'STAFF_ASSIGNED', 'INVITED', 'DRAFT', 'SUBMITTED', 'NEEDS_REVISION', 'APPROVED', 'PUBLISHED', 'INACTIVE');
create type public.join_type as enum (
  'OPEN', 'APPLICATION', 'TRYOUT', 'AUDITION', 'INVITATION', 'COURSE_BASED', 'OTHER');
-- Structured yes/no answer for teacher-facing questions that may vary or not apply.
create type public.answer as enum ('YES', 'NO', 'VARIES', 'NOT_APPLICABLE');
create type public.activity_nature as enum (
  'COMPETITIVE', 'RECREATIONAL', 'SERVICE', 'CREATIVE', 'ACADEMIC', 'MIXED');
create type public.experience_level as enum ('NONE', 'BEGINNER_FRIENDLY', 'SOME_HELPFUL', 'ADVANCED');
create type public.season as enum ('FALL', 'WINTER', 'SPRING', 'SUMMER', 'YEAR_ROUND');

-- ---------------------------------------------------------------------------------------------
-- Categories per activity (one primary)
-- ---------------------------------------------------------------------------------------------
create table public.activity_categories (
  activity_id uuid not null,
  category_id uuid not null,
  school_id uuid not null,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (activity_id, category_id),
  foreign key (activity_id, school_id) references public.activities (id, school_id) on delete cascade,
  foreign key (category_id, school_id) references public.categories (id, school_id)
);
create unique index activity_categories_one_primary on public.activity_categories (activity_id) where is_primary;
create index activity_categories_category on public.activity_categories (category_id);

-- ---------------------------------------------------------------------------------------------
-- Activity profile: one per activity per academic year
-- ---------------------------------------------------------------------------------------------
create table public.activity_profiles (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  activity_id uuid not null,
  academic_year_id uuid not null,
  status public.profile_status not null default 'SETUP',

  -- Step 2: what the activity is
  summary text check (summary is null or char_length(summary) <= 200),
  description text check (description is null or char_length(description) <= 5000),
  what_students_do text check (what_students_do is null or char_length(what_students_do) <= 3000),
  typical_session text check (typical_session is null or char_length(typical_session) <= 3000),
  goals text check (goals is null or char_length(goals) <= 3000),
  ideal_student text check (ideal_student is null or char_length(ideal_student) <= 3000),
  nature public.activity_nature,

  -- Step 3: joining and eligibility (join windows arrive in Milestone 3)
  join_type public.join_type,
  join_type_other text check (join_type_other is null or char_length(join_type_other) <= 200),
  grade_levels smallint[] not null default '{}',
  prerequisites text check (prerequisites is null or char_length(prerequisites) <= 2000),
  course_prerequisites text check (course_prerequisites is null or char_length(course_prerequisites) <= 2000),
  experience_level public.experience_level,
  experience_notes text check (experience_notes is null or char_length(experience_notes) <= 2000),
  max_participants integer check (max_participants is null or max_participants between 1 and 10000),
  approx_participants integer check (approx_participants is null or approx_participants between 0 and 10000),
  join_steps text check (join_steps is null or char_length(join_steps) <= 3000),
  signup_url text check (signup_url is null or (signup_url ~* '^https?://[^\s]+$' and char_length(signup_url) <= 500)),

  -- Step 4: time commitment
  weekly_hours_min numeric(4, 1) check (weekly_hours_min is null or weekly_hours_min between 0 and 80),
  weekly_hours_typical numeric(4, 1) check (weekly_hours_typical is null or weekly_hours_typical between 0 and 80),
  weekly_hours_max numeric(4, 1) check (weekly_hours_max is null or weekly_hours_max between 0 and 80),
  outside_work public.answer,
  weekend_commitment public.answer,
  evening_commitment public.answer,
  travel_required public.answer,
  overnight_travel public.answer,
  seasonal_variation public.answer,
  busy_periods text check (busy_periods is null or char_length(busy_periods) <= 2000),
  major_events_per_year integer check (major_events_per_year is null or major_events_per_year between 0 and 500),
  seasons public.season[] not null default '{}',

  -- Step 7: leadership and contact
  sponsor_names text check (sponsor_names is null or char_length(sponsor_names) <= 300),
  contact_email text check (contact_email is null or contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  student_leaders text check (student_leaders is null or char_length(student_leaders) <= 1000),
  website_url text check (website_url is null or (website_url ~* '^https?://[^\s]+$' and char_length(website_url) <= 500)),
  social_links text[] not null default '{}',
  question_instructions text check (question_instructions is null or char_length(question_instructions) <= 2000),
  next_meeting_info text check (next_meeting_info is null or char_length(next_meeting_info) <= 1000),

  -- Step 8: costs, equipment, transportation
  has_fees public.answer,
  fee_amount numeric(8, 2) check (fee_amount is null or fee_amount between 0 and 100000),
  fee_notes text check (fee_notes is null or char_length(fee_notes) <= 1000),
  additional_costs text check (additional_costs is null or char_length(additional_costs) <= 1000),
  equipment text check (equipment is null or char_length(equipment) <= 1000),
  transportation text check (transportation is null or char_length(transportation) <= 1000),
  fundraising text check (fundraising is null or char_length(fundraising) <= 1000),
  practical_notes text check (practical_notes is null or char_length(practical_notes) <= 2000),

  -- Lifecycle / audit
  submitted_at timestamptz,
  published_at timestamptz,
  last_verified_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.user_profiles (id) on delete set null,
  review_note text check (review_note is null or char_length(review_note) <= 2000),
  created_by uuid references public.user_profiles (id) on delete set null,
  updated_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (activity_id, academic_year_id),
  unique (id, school_id),
  unique (id, activity_id, school_id),
  foreign key (activity_id, school_id) references public.activities (id, school_id) on delete cascade,
  foreign key (academic_year_id, school_id) references public.academic_years (id, school_id),
  constraint profiles_hours_order check (
    (weekly_hours_min is null or weekly_hours_typical is null or weekly_hours_min <= weekly_hours_typical)
    and (weekly_hours_typical is null or weekly_hours_max is null or weekly_hours_typical <= weekly_hours_max)
    and (weekly_hours_min is null or weekly_hours_max is null or weekly_hours_min <= weekly_hours_max)),
  constraint profiles_grades check (grade_levels <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]),
  constraint profiles_social_links check (cardinality(social_links) <= 10)
);
create index activity_profiles_school_status on public.activity_profiles (school_id, status);

-- ---------------------------------------------------------------------------------------------
-- Visibility helpers
-- ---------------------------------------------------------------------------------------------
create function private.current_academic_year(p_school_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select y.id from public.academic_years y where y.school_id = p_school_id and y.is_current limit 1;
$$;

-- Students (any member) see an activity only while its current-year profile is PUBLISHED.
create function private.is_published_now(p_activity_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.activity_profiles p
    join public.activities a on a.id = p.activity_id
    join public.academic_years y on y.id = p.academic_year_id and y.is_current
    where p.activity_id = p_activity_id and p.status = 'PUBLISHED' and not a.is_retired
  );
$$;

create function private.can_view_activity(p_activity_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.activities a
    where a.id = p_activity_id
      and (
        private.is_admin(a.school_id)
        or private.is_activity_staff(a.id)
        or (private.is_member(a.school_id) and private.is_published_now(a.id))
      )
  );
$$;

create function private.can_view_profile(p_profile_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.activity_profiles p
    join public.activities a on a.id = p.activity_id
    left join public.academic_years y on y.id = p.academic_year_id
    where p.id = p_profile_id
      and (
        private.is_admin(p.school_id)
        or private.is_activity_staff(p.activity_id)
        or (private.is_member(p.school_id) and p.status = 'PUBLISHED' and y.is_current and not a.is_retired)
      )
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Publish requirements: one place in SQL, mirrored in src/lib/activities/questionnaire.ts.
-- Returns the machine keys of missing required fields.
-- ---------------------------------------------------------------------------------------------
create function private.profile_missing_fields(p public.activity_profiles) returns text[]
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
  if p.experience_level is null then missing := array_append(missing, 'experience_level'); end if;
  if nullif(btrim(p.join_steps), '') is null then missing := array_append(missing, 'join_steps'); end if;
  if p.weekly_hours_typical is null then missing := array_append(missing, 'weekly_hours_typical'); end if;
  if cardinality(p.seasons) = 0 then missing := array_append(missing, 'seasons'); end if;
  if nullif(btrim(p.sponsor_names), '') is null then missing := array_append(missing, 'sponsor_names'); end if;
  if nullif(btrim(p.contact_email), '') is null then missing := array_append(missing, 'contact_email'); end if;
  if p.has_fees is null then missing := array_append(missing, 'has_fees'); end if;
  return missing;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Status guard: lifecycle transitions, role checks, timestamps, review fields, publish rules.
-- ---------------------------------------------------------------------------------------------
create function private.guard_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean;
  v_staff boolean;
  v_require_review boolean;
  v_missing text[];
  v_from public.profile_status := old.status;
  v_to public.profile_status := new.status;
begin
  -- Server-side maintenance (seed scripts, service role) is not restricted by the role matrix.
  if v_uid is null then
    return new;
  end if;

  -- A pure "touch" (only the timestamps change, e.g. when a meeting or event is edited) is allowed.
  if (to_jsonb(new) - 'updated_at' - 'updated_by') = (to_jsonb(old) - 'updated_at' - 'updated_by') then
    return new;
  end if;

  v_admin := private.is_admin(old.school_id);
  v_staff := private.is_activity_staff(old.activity_id);
  select s.require_review into v_require_review from public.schools s where s.id = old.school_id;

  -- Review fields are admin-only.
  if not v_admin and (new.review_note is distinct from old.review_note) then
    raise exception 'Only an administrator can write review notes.' using errcode = '42501';
  end if;

  -- Saving content on a not-yet-started profile moves it to DRAFT automatically.
  if v_to = v_from and v_from in ('SETUP', 'STAFF_ASSIGNED', 'INVITED') then
    new.status := 'DRAFT';
    v_to := 'DRAFT';
  end if;

  if v_to <> v_from then
    if not v_admin then
      if not v_staff then
        raise exception 'You cannot change the status of this activity.' using errcode = '42501';
      end if;
      if not (
        (v_to = 'DRAFT' and v_from in ('SETUP', 'STAFF_ASSIGNED', 'INVITED', 'NEEDS_REVISION'))
        or (v_to = 'SUBMITTED' and v_from in ('SETUP', 'STAFF_ASSIGNED', 'INVITED', 'DRAFT', 'NEEDS_REVISION'))
        or (v_to = 'PUBLISHED' and v_from = 'APPROVED')
        or (v_to = 'PUBLISHED' and not v_require_review and v_from in ('DRAFT', 'NEEDS_REVISION', 'SUBMITTED'))
      ) then
        raise exception 'Staff cannot move an activity from % to %.', v_from, v_to using errcode = '42501';
      end if;
    end if;

    if v_to = 'SUBMITTED' then
      new.submitted_at := now();
      new.last_verified_at := now();
    elsif v_to = 'PUBLISHED' then
      new.published_at := coalesce(old.published_at, now());
      new.last_verified_at := now();
    end if;
    if v_admin and v_to in ('NEEDS_REVISION', 'APPROVED', 'PUBLISHED') and v_from in ('SUBMITTED', 'APPROVED') then
      new.reviewed_at := now();
      new.reviewed_by := v_uid;
    end if;
  end if;

  -- Staff can confirm the information is still accurate ("mark as verified").
  if new.last_verified_at is distinct from old.last_verified_at then
    new.last_verified_at := now();
  end if;

  if new.status in ('SUBMITTED', 'APPROVED', 'PUBLISHED') then
    v_missing := private.profile_missing_fields(new);
    if cardinality(v_missing) > 0 then
      raise exception 'Some required information is missing: %', array_to_string(v_missing, ', ')
        using errcode = '23514', hint = 'missing_required_fields';
    end if;
  end if;

  return new;
end;
$$;

-- New profiles start before publishing (rollover and setup create them as drafts); publishing
-- always goes through the update guard above, which checks required answers.
create function private.guard_profile_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and new.status not in ('SETUP', 'STAFF_ASSIGNED', 'INVITED', 'DRAFT') then
    raise exception 'New activity profiles start as drafts.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Only admins retire an activity or bring it back.
create function private.guard_activity_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and new.is_retired is distinct from old.is_retired
     and not private.is_admin(old.school_id) then
    raise exception 'Only an administrator can retire an activity.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger touch before update on public.activity_profiles for each row execute function private.touch_row();
create trigger keys before update on public.activity_profiles
  for each row execute function private.prevent_key_changes('id', 'school_id', 'activity_id', 'academic_year_id', 'created_by');
create trigger guard before update on public.activity_profiles
  for each row execute function private.guard_profile_update();
create trigger guard_insert before insert on public.activity_profiles
  for each row execute function private.guard_profile_insert();
create trigger stamp before insert on public.activity_profiles
  for each row execute function private.stamp_created_by();
create trigger guard_retire before update on public.activities
  for each row execute function private.guard_activity_update();

-- ---------------------------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------------------------
create function private.slugify(p text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(lower(p), '[^a-z0-9]+', '-', 'g')), ''), 'activity');
$$;

-- Creates activity + primary category + current-year DRAFT profile (+ maintainer row for staff).
create function public.create_activity_draft(
  p_school_id uuid,
  p_name text,
  p_activity_type_id uuid,
  p_primary_category_id uuid,
  p_short_name text default null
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

  insert into public.activities (school_id, slug, name, short_name, activity_type_id, created_by, updated_by)
  values (p_school_id, v_slug, btrim(p_name), nullif(btrim(coalesce(p_short_name, '')), ''), p_activity_type_id, v_uid, v_uid)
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

-- Replaces an activity's categories atomically (exactly one primary).
create function public.set_activity_categories(
  p_activity_id uuid,
  p_primary_category_id uuid,
  p_additional_category_ids uuid[] default '{}'
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  if not private.can_edit_activity(p_activity_id) then
    raise exception 'You cannot edit this activity.' using errcode = '42501';
  end if;
  if p_primary_category_id is null then
    raise exception 'Choose a primary category.' using errcode = '23514';
  end if;
  if cardinality(coalesce(p_additional_category_ids, '{}')) > 6 then
    raise exception 'Choose up to 6 additional categories.' using errcode = '23514';
  end if;
  select school_id into v_school from public.activities where id = p_activity_id;

  delete from public.activity_categories where activity_id = p_activity_id;
  insert into public.activity_categories (activity_id, category_id, school_id, is_primary)
  values (p_activity_id, p_primary_category_id, v_school, true);
  insert into public.activity_categories (activity_id, category_id, school_id, is_primary)
  select p_activity_id, c, v_school, false
  from unnest(coalesce(p_additional_category_ids, '{}')) as c
  where c <> p_primary_category_id
  on conflict do nothing;
  update public.activities set updated_at = now(), updated_by = auth.uid() where id = p_activity_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------------------------
alter table public.activity_categories enable row level security;
alter table public.activity_profiles enable row level security;

-- Narrow activity visibility now that publishing exists.
drop policy activities_read on public.activities;
create policy activities_read on public.activities for select to authenticated
  using ((select private.can_view_activity(id)));

create policy activity_categories_read on public.activity_categories for select to authenticated
  using ((select private.can_view_activity(activity_id)));
create policy activity_categories_editor_insert on public.activity_categories for insert to authenticated
  with check ((select private.can_edit_activity(activity_id)));
create policy activity_categories_editor_delete on public.activity_categories for delete to authenticated
  using ((select private.can_edit_activity(activity_id)));

create policy activity_profiles_read on public.activity_profiles for select to authenticated
  using ((select private.can_view_profile(id)));
create policy activity_profiles_admin_insert on public.activity_profiles for insert to authenticated
  with check ((select private.is_admin(school_id)));
create policy activity_profiles_editor_update on public.activity_profiles for update to authenticated
  using ((select private.can_edit_activity(activity_id))) with check ((select private.can_edit_activity(activity_id)));

-- ---------------------------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------------------------
revoke all on public.activity_categories, public.activity_profiles from anon, authenticated;

grant select, insert, delete on public.activity_categories to authenticated;

grant select on public.activity_profiles to authenticated;
grant insert (school_id, activity_id, academic_year_id, status) on public.activity_profiles to authenticated;
grant update (
  status, summary, description, what_students_do, typical_session, goals, ideal_student, nature,
  join_type, join_type_other, grade_levels, prerequisites, course_prerequisites, experience_level,
  experience_notes, max_participants, approx_participants, join_steps, signup_url,
  weekly_hours_min, weekly_hours_typical, weekly_hours_max, outside_work, weekend_commitment,
  evening_commitment, travel_required, overnight_travel, seasonal_variation, busy_periods,
  major_events_per_year, seasons,
  sponsor_names, contact_email, student_leaders, website_url, social_links, question_instructions,
  next_meeting_info,
  has_fees, fee_amount, fee_notes, additional_costs, equipment, transportation, fundraising, practical_notes,
  last_verified_at, review_note
) on public.activity_profiles to authenticated;

-- Functions are not executable by default (Postgres grants EXECUTE to PUBLIC); re-grant only what
-- policies and the app call directly. Helpers used inside SECURITY DEFINER code need no grant.
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.has_role(uuid, public.app_role[]),
  private.is_member(uuid),
  private.is_admin(uuid),
  private.is_staff_or_admin(uuid),
  private.administers_user(uuid),
  private.is_activity_staff(uuid),
  private.can_edit_activity(uuid),
  private.can_view_activity(uuid),
  private.can_view_profile(uuid),
  private.is_valid_timezone(text),
  private.valid_domains(text[])
to authenticated;
grant execute on function
  public.claim_school_memberships(),
  public.create_activity_draft(uuid, text, uuid, uuid, text),
  public.set_activity_categories(uuid, uuid, uuid[])
to authenticated;
