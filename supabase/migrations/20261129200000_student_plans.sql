-- Milestone 5: private saved activities ("My Plan").
-- One default plan per user per school today; the table allows more plans later without redesign.
-- Plans are private: only the owner can read or change them. No staff/admin policies exist.

create table public.student_plans (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  user_id uuid not null references public.user_profiles (id) on delete cascade,
  name text not null default 'My Plan' check (char_length(btrim(name)) between 1 and 60),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, school_id, user_id)
);
create unique index student_plans_one_default on public.student_plans (school_id, user_id) where is_default;

create table public.student_plan_activities (
  plan_id uuid not null,
  activity_id uuid not null,
  school_id uuid not null,
  user_id uuid not null,
  added_at timestamptz not null default now(),
  primary key (plan_id, activity_id),
  foreign key (plan_id, school_id, user_id) references public.student_plans (id, school_id, user_id) on delete cascade,
  foreign key (activity_id, school_id) references public.activities (id, school_id) on delete cascade
);
create index student_plan_activities_user on public.student_plan_activities (user_id, school_id);

create trigger touch before update on public.student_plans for each row execute function private.touch_row();
create trigger keys before update on public.student_plans
  for each row execute function private.prevent_key_changes('id', 'school_id', 'user_id');

-- ---------------------------------------------------------------------------------------------
-- RLS: owner only, and only while an active member of that school.
-- ---------------------------------------------------------------------------------------------
alter table public.student_plans enable row level security;
alter table public.student_plan_activities enable row level security;

create policy plans_owner_read on public.student_plans for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_member(school_id)));
create policy plans_owner_insert on public.student_plans for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_member(school_id)));
create policy plans_owner_update on public.student_plans for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select private.is_member(school_id)));
create policy plans_owner_delete on public.student_plans for delete to authenticated
  using (user_id = (select auth.uid()));

create policy plan_items_owner_read on public.student_plan_activities for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_member(school_id)));
-- Only activities the user can currently see may be saved.
create policy plan_items_owner_insert on public.student_plan_activities for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.can_view_activity(activity_id)));
create policy plan_items_owner_delete on public.student_plan_activities for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.student_plans, public.student_plan_activities from anon, authenticated;
grant select, insert, delete on public.student_plans to authenticated;
grant update (name) on public.student_plans to authenticated;
grant select, insert, delete on public.student_plan_activities to authenticated;

-- ---------------------------------------------------------------------------------------------
-- RPC: save or unsave an activity in the caller's default plan (creating the plan if needed).
-- Runs with the caller's rights (SECURITY INVOKER), so RLS applies to every statement.
-- ---------------------------------------------------------------------------------------------
create function public.set_activity_saved(p_activity_id uuid, p_saved boolean) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_school uuid;
  v_plan uuid;
begin
  if v_uid is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  select a.school_id into v_school from public.activities a where a.id = p_activity_id;
  if v_school is null then
    raise exception 'That activity is not available.' using errcode = '42501';
  end if;

  select p.id into v_plan from public.student_plans p
  where p.school_id = v_school and p.user_id = v_uid and p.is_default;
  if v_plan is null then
    insert into public.student_plans (school_id, user_id, is_default)
    values (v_school, v_uid, true)
    on conflict (school_id, user_id) where is_default do nothing
    returning id into v_plan;
    if v_plan is null then
      select p.id into v_plan from public.student_plans p
      where p.school_id = v_school and p.user_id = v_uid and p.is_default;
    end if;
  end if;

  if p_saved then
    insert into public.student_plan_activities (plan_id, activity_id, school_id, user_id)
    values (v_plan, p_activity_id, v_school, v_uid)
    on conflict (plan_id, activity_id) do nothing;
  else
    delete from public.student_plan_activities where plan_id = v_plan and activity_id = p_activity_id;
  end if;
  return p_saved;
end;
$$;

revoke execute on function public.set_activity_saved(uuid, boolean) from public, anon;
grant execute on function public.set_activity_saved(uuid, boolean) to authenticated;
