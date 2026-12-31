-- Teachers and administrators have a calendar of their own too (docs/decisions/016-calendar.md).
-- Nothing else changes: a calendar is private, so only its owner can read or change it.

alter policy personal_events_owner_read on public.personal_events
  using (user_id = (select auth.uid()) and (select private.is_member(school_id)));
alter policy personal_events_owner_insert on public.personal_events
  with check (user_id = (select auth.uid()) and (select private.is_member(school_id)));
alter policy personal_events_owner_update on public.personal_events
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select private.is_member(school_id)));

alter policy calendar_settings_owner_read on public.calendar_settings
  using (user_id = (select auth.uid()) and (select private.is_member(school_id)));
alter policy calendar_settings_owner_insert on public.calendar_settings
  with check (user_id = (select auth.uid()) and (select private.is_member(school_id)));
alter policy calendar_settings_owner_update on public.calendar_settings
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select private.is_member(school_id)));
