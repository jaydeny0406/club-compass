-- Milestone 8: the same access rules, but faster.
--
-- Who may see what doesn't change. Until now the database asked "may this person see this?" again
-- for every single row. Explore in a school with 150 clubs asked about 1,600 times, and that took
-- most of a second. Now it finds out once per question which schools, clubs and yearly pages the
-- person may see, and only looks up each row in that list.
--
-- The rules for changing something still ask row by row (can_edit_activity): they are about one row
-- at a time. supabase/tests/13_access_lists.sql checks that both ways always agree.

-- ---------------------------------------------------------------------------------------------
-- The lists. Each one says which question about a single row it answers for all rows at once.
-- ---------------------------------------------------------------------------------------------

/* has_role() */
create function private.my_schools(p_roles public.app_role[] default '{STUDENT,STAFF,ADMIN}') returns setof uuid
language sql stable security definer set search_path = '' rows 2 as $$
  select m.school_id
  from public.school_memberships m
  where m.user_id = (select auth.uid()) and m.is_active and m.role = any (p_roles);
$$;

/* is_activity_staff() */
create function private.my_clubs() returns setof uuid
language sql stable security definer set search_path = '' rows 5 as $$
  select s.activity_id
  from public.activity_staff s
  join public.school_memberships m
    on m.school_id = s.school_id and m.user_id = s.user_id and m.is_active and m.role in ('STAFF', 'ADMIN')
  where s.user_id = (select auth.uid());
$$;

/* can_edit_activity() */
create function private.editable_clubs() returns setof uuid
language sql stable security definer set search_path = '' rows 100 as $$
  select a.id from public.activities a where a.school_id in (select private.my_schools('{ADMIN}'))
  union
  select private.my_clubs();
$$;

/* can_view_activity() */
create function private.viewable_clubs() returns setof uuid
language sql stable security definer set search_path = '' rows 100 as $$
  select private.editable_clubs()
  union
  select a.id
  from public.activities a
  join public.academic_years y on y.school_id = a.school_id and y.is_current
  join public.activity_profiles p on p.activity_id = a.id and p.academic_year_id = y.id and p.status = 'PUBLISHED'
  where a.school_id in (select private.my_schools()) and not a.is_retired;
$$;

/* The yearly page of a club: teachers and administrators see every year, everyone else the current one. */
create function private.viewable_profiles() returns setof uuid
language sql stable security definer set search_path = '' rows 100 as $$
  select p.id from public.activity_profiles p where p.activity_id in (select private.editable_clubs())
  union
  select p.id
  from public.activities a
  join public.academic_years y on y.school_id = a.school_id and y.is_current
  join public.activity_profiles p on p.activity_id = a.id and p.academic_year_id = y.id and p.status = 'PUBLISHED'
  where a.school_id in (select private.my_schools()) and not a.is_retired;
$$;

revoke execute on function
  private.my_schools(public.app_role[]), private.my_clubs(), private.editable_clubs(), private.viewable_clubs(), private.viewable_profiles()
  from public, anon;
grant execute on function
  private.my_schools(public.app_role[]), private.my_clubs(), private.editable_clubs(), private.viewable_clubs(), private.viewable_profiles()
  to authenticated;

-- ---------------------------------------------------------------------------------------------
-- The rules for reading
-- ---------------------------------------------------------------------------------------------
-- For everyone at the school.
alter policy academic_years_read on public.academic_years using (school_id in (select private.my_schools()));
alter policy activity_types_read on public.activity_types using (school_id in (select private.my_schools()));
alter policy categories_read on public.categories using (school_id in (select private.my_schools()));
alter policy school_hours_read on public.school_hours using (school_id in (select private.my_schools()));
alter policy school_days_off_read on public.school_days_off using (school_id in (select private.my_schools()));

-- Clubs and what belongs to them.
alter policy activities_read on public.activities using (id in (select private.viewable_clubs()));
alter policy activity_categories_read on public.activity_categories using (activity_id in (select private.viewable_clubs()));
alter policy activity_pictures_read on public.activity_pictures using (activity_id in (select private.viewable_clubs()));
alter policy activity_profiles_read on public.activity_profiles using (id in (select private.viewable_profiles()));
alter policy meetings_read on public.recurring_meetings using (profile_id in (select private.viewable_profiles()));
alter policy events_read on public.activity_events using (profile_id in (select private.viewable_profiles()));

-- For the club's teachers and the administrators.
alter policy activity_staff_read on public.activity_staff
  using (school_id in (select private.my_schools('{ADMIN}')) or activity_id in (select private.my_clubs()));
alter policy interests_read on public.activity_interests
  using ((user_id = (select auth.uid()) and school_id in (select private.my_schools())) or activity_id in (select private.editable_clubs()));

-- For administrators.
alter policy memberships_read on public.school_memberships
  using (user_id = (select auth.uid()) or school_id in (select private.my_schools('{ADMIN}')));
alter policy activity_log_admin_read on public.activity_log using (school_id in (select private.my_schools('{ADMIN}')));
alter policy staff_invites_admin_read on public.activity_staff_invites using (school_id in (select private.my_schools('{ADMIN}')));
alter policy imports_admin_read on public.directory_imports using (school_id in (select private.my_schools('{ADMIN}')));
alter policy import_items_admin_read on public.directory_import_items using (school_id in (select private.my_schools('{ADMIN}')));

-- Only for the person themselves.
alter policy plans_owner_read on public.student_plans using (user_id = (select auth.uid()) and school_id in (select private.my_schools()));
alter policy plan_items_owner_read on public.student_plan_activities using (user_id = (select auth.uid()) and school_id in (select private.my_schools()));
alter policy personal_events_owner_read on public.personal_events using (user_id = (select auth.uid()) and school_id in (select private.my_schools()));
alter policy calendar_settings_owner_read on public.calendar_settings using (user_id = (select auth.uid()) and school_id in (select private.my_schools()));

-- Marking students as added goes through a whole list of them.
alter policy interests_mark_added on public.activity_interests
  using (activity_id in (select private.editable_clubs())) with check (activity_id in (select private.editable_clubs()));

-- Only the rules above used it.
drop function private.can_view_profile(uuid);
