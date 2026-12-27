-- "I'm interested": a student leaves their details for one club, and that club's teachers and the
-- school's administrators see them in a list (docs/decisions/015-im-interested.md).
-- Nobody writes here directly. Students go through the two functions below, which check everything;
-- teachers can only mark a student as added to their own email list.

create table public.activity_interests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  activity_id uuid not null,
  academic_year_id uuid not null,
  user_id uuid not null references public.user_profiles (id) on delete cascade,
  student_name text not null check (char_length(btrim(student_name)) between 1 and 100 and student_name !~ '[[:cntrl:]]'),
  -- Copied from the account by send_interest, so nobody can sign up with someone else's address.
  student_email text not null,
  grade smallint check (grade between 9 and 12),
  is_new boolean,
  student_number text check (student_number ~ '^[0-9A-Za-z-]{3,20}$'),
  interested_at timestamptz not null default now(),
  -- When a teacher marked the student as added to the club's own email list.
  added_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (activity_id, academic_year_id, user_id),
  foreign key (activity_id, school_id) references public.activities (id, school_id) on delete cascade,
  foreign key (academic_year_id, school_id) references public.academic_years (id, school_id) on delete cascade,
  -- After "No longer interested" only the name, the email and the dates are kept.
  constraint activity_interests_details check (
    case when withdrawn_at is null
      then num_nulls(grade, is_new, student_number) = 0
      else num_nonnulls(grade, is_new, student_number) = 0
    end
  )
);
create index activity_interests_user on public.activity_interests (user_id, school_id);

create trigger touch before update on public.activity_interests for each row execute function private.touch_row();
create trigger keys before update on public.activity_interests
  for each row execute function private.prevent_key_changes('id', 'school_id', 'activity_id', 'academic_year_id', 'user_id');

-- ---------------------------------------------------------------------------------------------
-- RLS: the student's own entries, and the club's teachers and administrators. Nobody else: not
-- other students (student leaders are students too), and not teachers of other clubs.
-- ---------------------------------------------------------------------------------------------
alter table public.activity_interests enable row level security;

create policy interests_read on public.activity_interests for select to authenticated
  using (
    (user_id = (select auth.uid()) and (select private.is_member(school_id)))
    or (select private.can_edit_activity(activity_id))
  );
create policy interests_mark_added on public.activity_interests for update to authenticated
  using ((select private.can_edit_activity(activity_id)))
  with check ((select private.can_edit_activity(activity_id)));

revoke all on public.activity_interests from anon, authenticated;
grant select on public.activity_interests to authenticated;
grant update (added_at) on public.activity_interests to authenticated;

-- ---------------------------------------------------------------------------------------------
-- RPC: send the details, or correct them.
-- ---------------------------------------------------------------------------------------------
create function public.send_interest(
  p_activity_id uuid,
  p_name text,
  p_grade integer,
  p_is_new boolean,
  p_student_number text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  select a.school_id into v_school from public.activities a where a.id = p_activity_id;
  if v_school is not null and not private.has_role(v_school, array['STUDENT']::public.app_role[]) then
    raise exception 'Only students of this school can send this form.' using errcode = '42501';
  end if;
  if v_school is null or not private.is_published_now(p_activity_id) then
    raise exception 'That activity is not available.' using errcode = '42501';
  end if;

  insert into public.activity_interests as i
    (school_id, activity_id, academic_year_id, user_id, student_name, student_email, grade, is_new, student_number)
  select v_school, p_activity_id, private.current_academic_year(v_school), u.id, btrim(p_name), u.email, p_grade, p_is_new, btrim(p_student_number)
  from public.user_profiles u
  where u.id = (select auth.uid())
  on conflict (activity_id, academic_year_id, user_id) do update
  set student_name = excluded.student_name,
      student_email = excluded.student_email,
      grade = excluded.grade,
      is_new = excluded.is_new,
      student_number = excluded.student_number,
      -- A student who comes back has to be added again. Correcting details changes neither date.
      interested_at = case when i.withdrawn_at is null then i.interested_at else now() end,
      added_at = case when i.withdrawn_at is null then i.added_at end,
      withdrawn_at = null;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPC: "No longer interested". Works even when the club's page was taken down since.
-- ---------------------------------------------------------------------------------------------
create function public.withdraw_interest(p_activity_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.activity_interests i
  set withdrawn_at = now(), grade = null, is_new = null, student_number = null
  where i.activity_id = p_activity_id
    and i.user_id = (select auth.uid())
    and i.academic_year_id = private.current_academic_year(i.school_id)
    and i.withdrawn_at is null;
$$;

revoke execute on function public.send_interest(uuid, text, integer, boolean, text) from public, anon;
revoke execute on function public.withdraw_interest(uuid) from public, anon;
grant execute on function public.send_interest(uuid, text, integer, boolean, text) to authenticated;
grant execute on function public.withdraw_interest(uuid) to authenticated;
