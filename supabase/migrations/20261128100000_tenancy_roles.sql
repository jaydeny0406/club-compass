-- Milestone 1: schools, academic years, users, memberships/roles, activity identity, staff
-- assignment, and the Row Level Security foundation. See docs/architecture.md sections 1-4.

-- ---------------------------------------------------------------------------------------------
-- Schemas, privileges
-- ---------------------------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

-- Supabase grants everything to anon/authenticated by default. We grant only what is needed.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges for role postgres in schema private revoke execute on functions from public, anon, authenticated;

create type public.app_role as enum ('STUDENT', 'STAFF', 'ADMIN');

-- ---------------------------------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------------------------------
-- True when Postgres recognises the IANA timezone name. Declared immutable so it can be used in a
-- CHECK constraint; the timezone database only changes with Postgres upgrades.
create function private.is_valid_timezone(tz text) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  perform now() at time zone tz;
  return true;
exception when others then
  return false;
end;
$$;

create function private.valid_domains(domains text[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(bool_and(d ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'), true)
  from unnest(domains) as d;
$$;

-- Sets updated_at, and updated_by (when the table has it and a user is signed in).
create function private.touch_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if auth.uid() is not null and to_jsonb(new) ? 'updated_by' then
    new := jsonb_populate_record(new, jsonb_build_object('updated_by', auth.uid()));
  end if;
  return new;
end;
$$;

-- On insert, records the signed-in user in created_by (and updated_by, when present) so callers
-- cannot attribute rows to someone else. Maintenance inserts (no signed-in user) keep their values.
create function private.stamp_created_by() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    new := jsonb_populate_record(new, jsonb_build_object('created_by', auth.uid()));
    if to_jsonb(new) ? 'updated_by' then
      new := jsonb_populate_record(new, jsonb_build_object('updated_by', auth.uid()));
    end if;
  end if;
  return new;
end;
$$;

-- Raises if any of the columns named in TG_ARGV changed. Keeps ids and school_id immutable.
create function private.prevent_key_changes() returns trigger
language plpgsql set search_path = '' as $$
declare
  col text;
begin
  foreach col in array tg_argv loop
    if (to_jsonb(new) -> col) is distinct from (to_jsonb(old) -> col) then
      raise exception 'The % of this record cannot be changed.', col using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Schools and academic years
-- ---------------------------------------------------------------------------------------------
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  timezone text not null check (private.is_valid_timezone(timezone)),
  student_email_domains text[] not null default '{}' check (private.valid_domains(student_email_domains)),
  staff_email_domains text[] not null default '{}' check (private.valid_domains(staff_email_domains)),
  staff_can_create_activities boolean not null default true,
  require_review boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schools_domains_disjoint check (not (student_email_domains && staff_email_domains))
);

create table public.academic_years (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 4 and 40),
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academic_years_range check (end_date > start_date),
  unique (school_id, label),
  unique (id, school_id)
);
create unique index academic_years_one_current on public.academic_years (school_id) where is_current;

-- ---------------------------------------------------------------------------------------------
-- Users and memberships
-- ---------------------------------------------------------------------------------------------
create table public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text check (display_name is null or char_length(display_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.school_memberships (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  user_id uuid not null references public.user_profiles (id) on delete cascade,
  role public.app_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, user_id)
);
create index school_memberships_user on public.school_memberships (user_id);

-- Creates the application profile when an auth user is created (Google or local test account).
create function private.handle_new_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.user_profiles (id, email, display_name)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_auth_user();

create function private.sync_auth_user_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.user_profiles set email = lower(coalesce(new.email, '')) where id = new.id;
  return new;
end;
$$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row execute function private.sync_auth_user_email();

-- ---------------------------------------------------------------------------------------------
-- Permission predicates (SECURITY DEFINER so policies can consult memberships without recursion)
-- ---------------------------------------------------------------------------------------------
create function private.has_role(p_school_id uuid, p_roles public.app_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.school_memberships m
    where m.school_id = p_school_id
      and m.user_id = (select auth.uid())
      and m.is_active
      and m.role = any (p_roles)
  );
$$;

create function private.is_member(p_school_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(p_school_id, array['STUDENT', 'STAFF', 'ADMIN']::public.app_role[]);
$$;

create function private.is_admin(p_school_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(p_school_id, array['ADMIN']::public.app_role[]);
$$;

create function private.is_staff_or_admin(p_school_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(p_school_id, array['STAFF', 'ADMIN']::public.app_role[]);
$$;

-- True when the caller administers any school the target user belongs to.
create function private.administers_user(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.school_memberships target
    join public.school_memberships me
      on me.school_id = target.school_id
     and me.user_id = (select auth.uid())
     and me.is_active
     and me.role = 'ADMIN'
    where target.user_id = p_user_id
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Membership claiming by verified email domain. Only accounts signed in with Google count (the
-- school's Google Workspace vouches for the address); email/password accounts never claim a role.
-- Never grants ADMIN and never changes an existing membership.
-- ---------------------------------------------------------------------------------------------
create function public.claim_school_memberships()
returns table (school_slug text, school_name text, role public.app_role, is_active boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_domain text;
  v_google boolean;
begin
  if v_uid is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;

  select lower(u.email), u.email_confirmed_at into v_email, v_confirmed
  from auth.users u where u.id = v_uid;
  select exists (select 1 from auth.identities i where i.user_id = v_uid and i.provider = 'google') into v_google;

  if v_google and v_email is not null and v_confirmed is not null and position('@' in v_email) > 1 then
    v_domain := split_part(v_email, '@', 2);

    insert into public.school_memberships (school_id, user_id, role)
    select s.id, v_uid,
           case when v_domain = any (s.student_email_domains) then 'STUDENT'::public.app_role
                else 'STAFF'::public.app_role end
    from public.schools s
    where v_domain = any (s.student_email_domains) or v_domain = any (s.staff_email_domains)
    on conflict (school_id, user_id) do nothing;
  end if;

  return query
    select s.slug, s.name, m.role, m.is_active
    from public.school_memberships m
    join public.schools s on s.id = m.school_id
    where m.user_id = v_uid
    order by s.name;
end;
$$;

-- An admin cannot demote, deactivate or delete their own admin membership (prevents a school
-- locking itself out). Membership keys are kept immutable by the "keys" trigger below.
create function private.guard_membership_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.user_id = auth.uid() and old.role = 'ADMIN'
       and (new.role <> 'ADMIN' or not new.is_active) then
      raise exception 'You cannot remove your own admin access.' using errcode = '42501';
    end if;
  elsif tg_op = 'DELETE' then
    if old.user_id = auth.uid() and old.role = 'ADMIN' then
      raise exception 'You cannot remove your own admin access.' using errcode = '42501';
    end if;
    return old;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Activity identity: types, categories, activities, staff assignments
-- ---------------------------------------------------------------------------------------------
create table public.activity_types (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  code text not null check (code ~ '^[A-Z][A-Z0-9_]*$'),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, code),
  unique (id, school_id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  code text not null check (code ~ '^[A-Z][A-Z0-9_]*$'),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  color_key text not null check (color_key in (
    'stem', 'business', 'arts', 'music', 'writing', 'service', 'culture', 'civics',
    'health', 'athletics', 'recreation', 'academic', 'other')),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, code),
  unique (id, school_id)
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  short_name text check (short_name is null or char_length(btrim(short_name)) between 1 and 40),
  activity_type_id uuid not null,
  tags text[] not null default '{}',
  is_retired boolean not null default false,
  created_by uuid references public.user_profiles (id) on delete set null,
  updated_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, slug),
  unique (id, school_id),
  foreign key (activity_type_id, school_id) references public.activity_types (id, school_id),
  constraint activities_tag_limit check (cardinality(tags) <= 20)
);
create index activities_school on public.activities (school_id);

create table public.activity_staff (
  activity_id uuid not null,
  user_id uuid not null references public.user_profiles (id) on delete cascade,
  school_id uuid not null,
  title text check (title is null or char_length(btrim(title)) between 1 and 60),
  created_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (activity_id, user_id),
  foreign key (activity_id, school_id) references public.activities (id, school_id) on delete cascade
);
create index activity_staff_user on public.activity_staff (user_id);

-- Assigned maintainers must be active STAFF or ADMIN members of the same school.
create function private.guard_activity_staff() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.school_memberships m
    where m.school_id = new.school_id and m.user_id = new.user_id
      and m.is_active and m.role in ('STAFF', 'ADMIN')
  ) then
    raise exception 'Only staff members of this school can maintain its activities.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create function private.is_activity_staff(p_activity_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.activity_staff s
    join public.school_memberships m
      on m.school_id = s.school_id and m.user_id = s.user_id
     and m.is_active and m.role in ('STAFF', 'ADMIN')
    where s.activity_id = p_activity_id and s.user_id = (select auth.uid())
  );
$$;

create function private.can_edit_activity(p_activity_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.activities a
    where a.id = p_activity_id
      and (private.is_admin(a.school_id) or private.is_activity_staff(a.id))
  );
$$;

-- Default taxonomy for every new school (spec section 12 and Appendix B). Admins can edit later.
create function private.seed_school_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.activity_types (school_id, code, name, sort_order) values
    (new.id, 'CLUB', 'Club', 10),
    (new.id, 'SPORT', 'Sport', 20),
    (new.id, 'ACADEMIC_TEAM', 'Academic team', 30),
    (new.id, 'COMPETITION_TEAM', 'Competition team', 40),
    (new.id, 'PERFORMING_ARTS', 'Performing arts', 50),
    (new.id, 'SERVICE_ORGANIZATION', 'Service organization', 60),
    (new.id, 'HONOR_SOCIETY', 'Honor society', 70),
    (new.id, 'STUDENT_GOVERNMENT', 'Student government', 80),
    (new.id, 'PUBLICATION_MEDIA', 'Publication / media', 90),
    (new.id, 'RECREATION', 'Recreation', 100),
    (new.id, 'OTHER', 'Other', 999);

  insert into public.categories (school_id, code, name, color_key, sort_order) values
    (new.id, 'STEM', 'STEM', 'stem', 10),
    (new.id, 'BUSINESS', 'Business / Entrepreneurship', 'business', 20),
    (new.id, 'VISUAL_ARTS', 'Arts / Visual Arts', 'arts', 30),
    (new.id, 'PERFORMING_ARTS', 'Music / Performing Arts', 'music', 40),
    (new.id, 'WRITING_MEDIA', 'Writing / Media / Publication', 'writing', 50),
    (new.id, 'SERVICE', 'Service / Volunteering', 'service', 60),
    (new.id, 'CULTURE', 'Culture / Identity', 'culture', 70),
    (new.id, 'CIVICS', 'Government / Civics / Leadership', 'civics', 80),
    (new.id, 'HEALTH', 'Health / Medicine', 'health', 90),
    (new.id, 'ATHLETICS', 'Athletics', 'athletics', 100),
    (new.id, 'RECREATION', 'Recreation', 'recreation', 110),
    (new.id, 'ACADEMIC_COMPETITION', 'Academic Competition', 'academic', 120),
    (new.id, 'OTHER', 'Other', 'other', 999);
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------------------------
create trigger schools_seed_defaults after insert on public.schools
  for each row execute function private.seed_school_defaults();

create trigger touch before update on public.schools for each row execute function private.touch_row();
create trigger touch before update on public.academic_years for each row execute function private.touch_row();
create trigger touch before update on public.user_profiles for each row execute function private.touch_row();
create trigger touch before update on public.school_memberships for each row execute function private.touch_row();
create trigger touch before update on public.activity_types for each row execute function private.touch_row();
create trigger touch before update on public.categories for each row execute function private.touch_row();
create trigger touch before update on public.activities for each row execute function private.touch_row();

create trigger keys before update on public.schools for each row execute function private.prevent_key_changes('id');
create trigger keys before update on public.academic_years for each row execute function private.prevent_key_changes('id', 'school_id');
-- user_profiles.email is kept in sync from auth.users by a trigger; users cannot write it (no column grant).
create trigger keys before update on public.user_profiles for each row execute function private.prevent_key_changes('id');
create trigger keys before update on public.school_memberships for each row execute function private.prevent_key_changes('id', 'school_id', 'user_id');
create trigger keys before update on public.activity_types for each row execute function private.prevent_key_changes('id', 'school_id', 'code');
create trigger keys before update on public.categories for each row execute function private.prevent_key_changes('id', 'school_id', 'code');
create trigger keys before update on public.activities for each row execute function private.prevent_key_changes('id', 'school_id', 'created_by');
create trigger keys before update on public.activity_staff for each row execute function private.prevent_key_changes('activity_id', 'user_id', 'school_id');

create trigger guard before update or delete on public.school_memberships
  for each row execute function private.guard_membership_change();
create trigger guard before insert or update on public.activity_staff
  for each row execute function private.guard_activity_staff();

create trigger stamp before insert on public.activities for each row execute function private.stamp_created_by();
create trigger stamp before insert on public.activity_staff for each row execute function private.stamp_created_by();

-- ---------------------------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------------------------
alter table public.schools enable row level security;
alter table public.academic_years enable row level security;
alter table public.user_profiles enable row level security;
alter table public.school_memberships enable row level security;
alter table public.activity_types enable row level security;
alter table public.categories enable row level security;
alter table public.activities enable row level security;
alter table public.activity_staff enable row level security;

-- schools: public directory info; admins edit their own school's settings.
create policy schools_read on public.schools for select to anon, authenticated using (true);
create policy schools_admin_update on public.schools for update to authenticated
  using ((select private.is_admin(id))) with check ((select private.is_admin(id)));

-- academic years
create policy academic_years_read on public.academic_years for select to authenticated
  using ((select private.is_member(school_id)));
create policy academic_years_admin_insert on public.academic_years for insert to authenticated
  with check ((select private.is_admin(school_id)));
create policy academic_years_admin_update on public.academic_years for update to authenticated
  using ((select private.is_admin(school_id))) with check ((select private.is_admin(school_id)));

-- user profiles: yourself, or admins of a school you belong to.
create policy user_profiles_read on public.user_profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.administers_user(id)));
create policy user_profiles_update_self on public.user_profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- memberships: your own, or all of a school you administer. Only admins write.
create policy memberships_read on public.school_memberships for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin(school_id)));
create policy memberships_admin_insert on public.school_memberships for insert to authenticated
  with check ((select private.is_admin(school_id)));
create policy memberships_admin_update on public.school_memberships for update to authenticated
  using ((select private.is_admin(school_id))) with check ((select private.is_admin(school_id)));
create policy memberships_admin_delete on public.school_memberships for delete to authenticated
  using ((select private.is_admin(school_id)));

-- taxonomy: members read; admins write.
create policy activity_types_read on public.activity_types for select to authenticated
  using ((select private.is_member(school_id)));
create policy activity_types_admin_insert on public.activity_types for insert to authenticated
  with check ((select private.is_admin(school_id)));
create policy activity_types_admin_update on public.activity_types for update to authenticated
  using ((select private.is_admin(school_id))) with check ((select private.is_admin(school_id)));
create policy categories_read on public.categories for select to authenticated
  using ((select private.is_member(school_id)));
create policy categories_admin_insert on public.categories for insert to authenticated
  with check ((select private.is_admin(school_id)));
create policy categories_admin_update on public.categories for update to authenticated
  using ((select private.is_admin(school_id))) with check ((select private.is_admin(school_id)));

-- activities: members read (narrowed to published in Milestone 2); admins and assigned staff edit.
create policy activities_read on public.activities for select to authenticated
  using ((select private.is_member(school_id)));
create policy activities_admin_insert on public.activities for insert to authenticated
  with check ((select private.is_admin(school_id)));
create policy activities_editor_update on public.activities for update to authenticated
  using ((select private.can_edit_activity(id))) with check ((select private.can_edit_activity(id)));

-- staff assignments: admins manage; staff see assignments of activities they maintain.
create policy activity_staff_read on public.activity_staff for select to authenticated
  using ((select private.is_admin(school_id)) or (select private.is_activity_staff(activity_id)));
create policy activity_staff_admin_insert on public.activity_staff for insert to authenticated
  with check ((select private.is_admin(school_id)));
create policy activity_staff_admin_update on public.activity_staff for update to authenticated
  using ((select private.is_admin(school_id))) with check ((select private.is_admin(school_id)));
create policy activity_staff_admin_delete on public.activity_staff for delete to authenticated
  using ((select private.is_admin(school_id)));

-- ---------------------------------------------------------------------------------------------
-- Grants (explicit, least privilege). RLS still filters every row.
-- ---------------------------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

grant select (id, slug, name, timezone) on public.schools to anon;
grant select on public.schools to authenticated;
grant update (name, timezone, student_email_domains, staff_email_domains, staff_can_create_activities, require_review)
  on public.schools to authenticated;

grant select, insert on public.academic_years to authenticated;
grant update (label, start_date, end_date, is_current) on public.academic_years to authenticated;

grant select on public.user_profiles to authenticated;
grant update (display_name) on public.user_profiles to authenticated;

grant select, insert, delete on public.school_memberships to authenticated;
grant update (role, is_active) on public.school_memberships to authenticated;

grant select, insert on public.activity_types to authenticated;
grant update (name, sort_order, is_active) on public.activity_types to authenticated;
grant select, insert on public.categories to authenticated;
grant update (name, color_key, sort_order, is_active) on public.categories to authenticated;

grant select, insert on public.activities to authenticated;
grant update (name, short_name, slug, activity_type_id, tags, is_retired) on public.activities to authenticated;

grant select, insert, delete on public.activity_staff to authenticated;
grant update (title) on public.activity_staff to authenticated;

grant execute on function
  private.has_role(uuid, public.app_role[]),
  private.is_member(uuid),
  private.is_admin(uuid),
  private.is_staff_or_admin(uuid),
  private.administers_user(uuid),
  private.is_activity_staff(uuid),
  private.can_edit_activity(uuid),
  private.is_valid_timezone(text),
  private.valid_domains(text[])
to authenticated;

grant execute on function public.claim_school_memberships() to authenticated;
