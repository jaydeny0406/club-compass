-- Tools for administrators (docs/decisions/018-admin-tools.md): who has access, invitations, clubs that
-- were added by mistake, categories and formats, and a history of who changed what.

-- ---------------------------------------------------------------------------------------------
-- History. Only the triggers and functions below write it, and only administrators read it.
-- ---------------------------------------------------------------------------------------------
create type public.log_action as enum (
  'CLUB_ADDED', 'CLUB_EDITED', 'CLUB_DELETED', 'STATUS', 'CHECKED', 'PICTURE_ADDED', 'PICTURE_REMOVED',
  'TEACHER_ADDED', 'TEACHER_REMOVED', 'ROLE', 'ACCESS_OFF', 'ACCESS_ON', 'SCHOOL_YEAR');

create table public.activity_log (
  id bigint generated always as identity primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  -- The club, for as long as it exists. Its name stays, the way it was at that moment.
  activity_id uuid references public.activities (id) on delete set null,
  activity_name text,
  action public.log_action not null,
  -- The new status or role, the address of a teacher without an account, or the name of a school year.
  detail text,
  -- Who did it, and who it was about. Their names are looked up, so a deleted account leaves no name behind.
  user_id uuid references public.user_profiles (id) on delete set null,
  about_user_id uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index activity_log_school on public.activity_log (school_id, id desc);
create index activity_log_activity on public.activity_log (activity_id, id desc);
create index activity_log_user on public.activity_log (user_id);
create index activity_log_about_user on public.activity_log (about_user_id);

alter table public.activity_log enable row level security;
create policy activity_log_admin_read on public.activity_log for select to authenticated
  using ((select private.is_admin(school_id)));
revoke all on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;

create function private.write_log(
  p_school_id uuid, p_activity_id uuid, p_action public.log_action, p_detail text default null, p_about_user_id uuid default null
) returns void
language sql security definer set search_path = '' as $$
  -- The joins leave out what is being deleted at this very moment, such as the account of a teacher who left.
  insert into public.activity_log (school_id, activity_id, activity_name, action, detail, user_id, about_user_id)
  select s.id, a.id, a.name, p_action, p_detail, me.id, about.id
  from public.schools s
  left join public.activities a on a.id = p_activity_id
  left join public.user_profiles me on me.id = auth.uid()
  left join public.user_profiles about on about.id = p_about_user_id
  where s.id = p_school_id;
$$;

-- The form saves by itself every few seconds, so there is one entry per person, club and half a day.
create function private.log_edit(p_school_id uuid, p_activity_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not exists (
    select 1 from public.activity_log l
    where l.activity_id = p_activity_id and l.user_id = auth.uid()
      and l.action in ('CLUB_ADDED', 'CLUB_EDITED') and l.created_at > now() - interval '12 hours'
  ) then
    perform private.write_log(p_school_id, p_activity_id, 'CLUB_EDITED');
  end if;
end;
$$;

create function private.log_club() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_log(new.school_id, new.id, 'CLUB_ADDED');
  elsif tg_op = 'UPDATE' then
    perform private.log_edit(new.school_id, new.id);
  else
    insert into public.activity_log (school_id, activity_name, action, user_id)
    select s.id, old.name, 'CLUB_DELETED', (select me.id from public.user_profiles me where me.id = auth.uid())
    from public.schools s where s.id = old.school_id;
  end if;
  return null;
end;
$$;
create trigger log after insert or update or delete on public.activities for each row execute function private.log_club();

-- Changes of a meeting or an event get here too, because they touch the profile.
create function private.log_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- The first answer turns a new club into a draft. That is an edit like any other.
  if new.status <> old.status and not (new.status = 'DRAFT' and old.status in ('SETUP', 'STAFF_ASSIGNED', 'INVITED')) then
    perform private.write_log(new.school_id, new.activity_id, 'STATUS', new.status::text);
  elsif new.last_verified_at is distinct from old.last_verified_at then
    perform private.write_log(new.school_id, new.activity_id, 'CHECKED');
  else
    perform private.log_edit(new.school_id, new.activity_id);
  end if;
  return null;
end;
$$;
create trigger log after update on public.activity_profiles for each row execute function private.log_profile();

create function private.log_picture() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'DELETE' then
    perform private.write_log(new.school_id, new.activity_id, 'PICTURE_ADDED');
  -- Not when the club itself is deleted.
  elsif exists (select 1 from public.activities a where a.id = old.activity_id) then
    perform private.write_log(old.school_id, old.activity_id, 'PICTURE_REMOVED');
  end if;
  return null;
end;
$$;
create trigger log after insert or delete or update of file_key on public.activity_pictures
  for each row execute function private.log_picture();

create function private.log_teacher() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- Teachers get a club themselves by adding it, or by signing in for the first time. Both are known already.
    if new.user_id is distinct from auth.uid() then
      perform private.write_log(new.school_id, new.activity_id, 'TEACHER_ADDED', null, new.user_id);
    end if;
  elsif exists (select 1 from public.activities a where a.id = old.activity_id) then
    perform private.write_log(old.school_id, old.activity_id, 'TEACHER_REMOVED', null, old.user_id);
  end if;
  return null;
end;
$$;
create trigger log after insert or delete on public.activity_staff for each row execute function private.log_teacher();

create function private.log_waiting_teacher() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_log(new.school_id, new.activity_id, 'TEACHER_ADDED', new.email);
  -- Someone who has an account now isn't waiting anymore, but keeps the club.
  elsif exists (select 1 from public.activities a where a.id = old.activity_id)
    and not exists (
      select 1 from public.school_memberships m join auth.users u on u.id = m.user_id
      where m.school_id = old.school_id and m.is_active and m.role in ('STAFF', 'ADMIN') and lower(u.email) = old.email) then
    perform private.write_log(old.school_id, old.activity_id, 'TEACHER_REMOVED', old.email);
  end if;
  return null;
end;
$$;
create trigger log after insert or delete on public.activity_staff_invites
  for each row execute function private.log_waiting_teacher();

create function private.log_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role <> old.role then
    perform private.write_log(new.school_id, null, 'ROLE', new.role::text, new.user_id);
  end if;
  if new.is_active <> old.is_active then
    perform private.write_log(
      new.school_id, null, (case when new.is_active then 'ACCESS_ON' else 'ACCESS_OFF' end)::public.log_action, null, new.user_id);
  end if;
  return null;
end;
$$;
create trigger log after update of role, is_active on public.school_memberships
  for each row execute function private.log_membership();

-- ---------------------------------------------------------------------------------------------
-- Who has access. People join by signing in (claim_school_memberships); nothing else adds or deletes a
-- membership. An administrator can turn staff into administrators and back, and turn access off and on.
-- ---------------------------------------------------------------------------------------------
drop policy memberships_admin_insert on public.school_memberships;
drop policy memberships_admin_delete on public.school_memberships;
revoke insert, delete on public.school_memberships from authenticated;

drop trigger guard on public.school_memberships;
create or replace function private.guard_membership_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Maintenance without a signed-in person, such as the first administrator of a new school.
  if auth.uid() is null then
    return new;
  end if;
  if new.role <> old.role and 'STUDENT' in (new.role, old.role) then
    raise exception 'Only staff can become administrators. The role of a student never changes.' using errcode = '42501';
  end if;
  if old.role = 'ADMIN' and (new.role <> 'ADMIN' or not new.is_active) then
    if new.user_id = auth.uid() then
      raise exception 'You cannot remove your own admin access.' using errcode = '42501';
    end if;
    -- Two administrators could do this to each other at the same moment, and the school would have none
    -- left. The second one waits here, and then isn't an administrator anymore.
    perform 1 from public.schools s where s.id = old.school_id for update;
    if not private.is_admin(old.school_id) then
      raise exception 'You are not an administrator anymore.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger guard before update on public.school_memberships
  for each row execute function private.guard_membership_change();

-- Someone who left may want their account deleted (in Supabase, docs/guides/admin-setup.md). That empties the
-- columns that name them. It was refused so far, and it must not make a page look newer than it is.
create or replace function private.prevent_key_changes() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_old jsonb := to_jsonb(old);
  v_new jsonb := to_jsonb(new);
  col text;
begin
  foreach col in array tg_argv loop
    if (v_new -> col) is distinct from (v_old -> col) and not (col = 'created_by' and v_new ->> col is null) then
      raise exception 'The % of this record cannot be changed.', col using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

create or replace function private.touch_row() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_people constant text[] := array['created_by', 'updated_by', 'reviewed_by', 'confirmed_by'];
begin
  if auth.uid() is null and to_jsonb(new) <> to_jsonb(old) and to_jsonb(new) - v_people = to_jsonb(old) - v_people then
    return new;
  end if;
  new.updated_at := now();
  if auth.uid() is not null and to_jsonb(new) ? 'updated_by' then
    new := jsonb_populate_record(new, jsonb_build_object('updated_by', auth.uid()));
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
  update public.activity_profiles set updated_at = now() where id = coalesce(new.profile_id, old.profile_id);
  return null;
end;
$$;

-- Who may sign in, and the time zone, are part of setting up a school (docs/guides/going-online.md).
revoke update on public.schools from authenticated;
grant update (name, staff_can_create_activities, require_review) on public.schools to authenticated;
-- That can be done with the server key too, and then the same rules have to be checked.
grant usage on schema private to service_role;
grant execute on function
  private.is_valid_timezone(text), private.valid_domains(text[]), private.valid_people(jsonb, integer)
to service_role;

-- ---------------------------------------------------------------------------------------------
-- Invitations. The administrator sends them from their own email. The private link brings a teacher to
-- the right school and club. It gives no rights: those come from signing in with the right address.
-- ---------------------------------------------------------------------------------------------
-- When an administrator last wrote to this teacher.
alter table public.activity_staff_invites add column invited_at timestamptz;
create policy staff_invites_admin_update on public.activity_staff_invites for update to authenticated
  using ((select private.is_admin(school_id))) with check ((select private.is_admin(school_id)));
grant update (invited_at) on public.activity_staff_invites to authenticated;

create table public.staff_invitations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) <= 254),
  -- Only the fingerprint (SHA-256) of the link's secret part.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null default now() + interval '30 days',
  created_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index staff_invitations_school on public.staff_invitations (school_id, email);
create index staff_invitations_created_by on public.staff_invitations (created_by);
-- Nobody can read this table. The two functions below are the only way to it.
alter table public.staff_invitations enable row level security;
revoke all on public.staff_invitations from anon, authenticated;

create function public.create_staff_invitation(p_school_id uuid, p_email text, p_token_hash text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_expires_at timestamptz;
begin
  if not private.is_admin(p_school_id) then
    raise exception 'Only an administrator can invite teachers.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.activity_staff_invites i where i.school_id = p_school_id and i.email = p_email) then
    raise exception 'This teacher isn’t waiting anymore. Refresh the page.' using errcode = '23514';
  end if;
  delete from public.staff_invitations i where i.school_id = p_school_id and i.expires_at < now() - interval '30 days';
  -- Links that were sent before keep working until they expire.
  insert into public.staff_invitations (school_id, email, token_hash, created_by)
  values (p_school_id, p_email, p_token_hash, auth.uid())
  returning expires_at into v_expires_at;
  return v_expires_at;
end;
$$;

-- For the signed-in person who opened a link: VALID, EXPIRED, OTHER_ACCOUNT or UNKNOWN.
create function public.check_staff_invitation(p_school_id uuid, p_token text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_invitation public.staff_invitations;
begin
  select * into v_invitation from public.staff_invitations i
  where i.school_id = p_school_id and i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if not found then
    return 'UNKNOWN';
  end if;
  if not exists (
    select 1 from auth.users u
    where u.id = auth.uid() and lower(u.email) = v_invitation.email and u.email_confirmed_at is not null
  ) then
    return 'OTHER_ACCOUNT';
  end if;
  return case when v_invitation.expires_at > now() then 'VALID' else 'EXPIRED' end;
end;
$$;

-- A typo in the address of a teacher who is waiting. Fixes it on the pages of their clubs, too, because
-- students write to it. ASSIGNED: the right address has an account already.
create function public.fix_teacher_email(p_school_id uuid, p_old_email text, p_new_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_new_email text := lower(btrim(coalesce(p_new_email, '')));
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
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Clubs that were added by mistake. Once students have seen a club, it can only be hidden.
-- ---------------------------------------------------------------------------------------------
create function public.delete_activity(p_activity_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  select a.school_id into v_school from public.activities a where a.id = p_activity_id for update;
  if v_school is null or not private.is_admin(v_school) then
    raise exception 'Only an administrator can delete a club.' using errcode = '42501';
  end if;
  -- Nobody can publish it from here on.
  perform 1 from public.activity_profiles p where p.activity_id = p_activity_id for update;
  if exists (
    select 1 from public.activity_profiles p
    where p.activity_id = p_activity_id and (p.published_at is not null or p.status = 'PUBLISHED')
  ) then
    raise exception 'Students have seen this club, so it can’t be deleted. You can mark it inactive instead.' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.directory_import_items i join public.directory_imports d on d.id = i.import_id
    where i.activity_id = p_activity_id and i.mode = 'NEW' and d.status <> 'DONE'
  ) then
    raise exception 'This club comes from an import that isn’t finished. Skip it there instead.' using errcode = '23514';
  end if;
  delete from public.activities where id = p_activity_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Categories and formats that a school doesn't need anymore. Their clubs move to another one first.
-- They aren't deleted, so they can come back.
-- ---------------------------------------------------------------------------------------------
create function public.retire_category(p_category_id uuid, p_move_to uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_row public.activity_categories;
  v_count integer := 0;
begin
  select c.school_id into v_school from public.categories c where c.id = p_category_id for update;
  if v_school is null or not private.is_admin(v_school) then
    raise exception 'Only an administrator can change the categories.' using errcode = '42501';
  end if;
  if p_move_to is not null and not exists (
    select 1 from public.categories c where c.id = p_move_to and c.school_id = v_school and c.is_active and c.id <> p_category_id
  ) then
    raise exception 'Choose another category for its clubs.' using errcode = '23514';
  end if;

  for v_row in delete from public.activity_categories ac where ac.category_id = p_category_id returning ac.* loop
    if p_move_to is null then
      raise exception 'Choose another category for its clubs.' using errcode = '23514';
    end if;
    insert into public.activity_categories as ac (activity_id, category_id, school_id, is_primary)
    values (v_row.activity_id, p_move_to, v_school, v_row.is_primary)
    -- A club that has both keeps the other one, as its main category if this one was.
    on conflict (activity_id, category_id) do update set is_primary = ac.is_primary or excluded.is_primary;
    v_count := v_count + 1;
  end loop;

  update public.categories set is_active = false where id = p_category_id;
  if not exists (select 1 from public.categories c where c.school_id = v_school and c.is_active) then
    raise exception 'A school needs at least one category.' using errcode = '23514';
  end if;
  return v_count;
end;
$$;

create function public.retire_activity_type(p_type_id uuid, p_move_to uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_count integer;
begin
  select t.school_id into v_school from public.activity_types t where t.id = p_type_id for update;
  if v_school is null or not private.is_admin(v_school) then
    raise exception 'Only an administrator can change the formats.' using errcode = '42501';
  end if;
  if p_move_to is not null and not exists (
    select 1 from public.activity_types t where t.id = p_move_to and t.school_id = v_school and t.is_active and t.id <> p_type_id
  ) then
    raise exception 'Choose another format for its clubs.' using errcode = '23514';
  end if;
  if p_move_to is null and exists (select 1 from public.activities a where a.school_id = v_school and a.activity_type_id = p_type_id) then
    raise exception 'Choose another format for its clubs.' using errcode = '23514';
  end if;

  update public.activities set activity_type_id = p_move_to where school_id = v_school and activity_type_id = p_type_id;
  get diagnostics v_count = row_count;
  update public.activity_types set is_active = false where id = p_type_id;
  if not exists (select 1 from public.activity_types t where t.school_id = v_school and t.is_active) then
    raise exception 'A school needs at least one format.' using errcode = '23514';
  end if;
  return v_count;
end;
$$;

revoke execute on function
  private.write_log(uuid, uuid, public.log_action, text, uuid), private.log_edit(uuid, uuid), private.log_club(), private.log_profile(),
  private.log_picture(), private.log_teacher(), private.log_waiting_teacher(), private.log_membership(),
  public.create_staff_invitation(uuid, text, text), public.check_staff_invitation(uuid, text), public.fix_teacher_email(uuid, text, text),
  public.delete_activity(uuid), public.retire_category(uuid, uuid), public.retire_activity_type(uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.create_staff_invitation(uuid, text, text), public.check_staff_invitation(uuid, text), public.fix_teacher_email(uuid, text, text),
  public.delete_activity(uuid), public.retire_category(uuid, uuid), public.retire_activity_type(uuid, uuid)
to authenticated;
