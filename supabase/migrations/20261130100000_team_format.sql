-- Product request (2026-11-30): is the activity individual-based, team-based, or both?
-- Required to publish. "Both" counts as individual and as team in Explore filters.
create type public.team_format as enum ('INDIVIDUAL', 'TEAM', 'BOTH');

alter table public.activity_profiles add column team_format public.team_format;
grant update (team_format) on public.activity_profiles to authenticated;

create or replace function private.profile_missing_fields(p public.activity_profiles) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare
  missing text[] := '{}';
begin
  if not exists (select 1 from public.activity_categories c where c.activity_id = p.activity_id and c.is_primary) then
    missing := array_append(missing, 'primary_category');
  end if;
  if nullif(btrim(p.summary), '') is null then missing := array_append(missing, 'summary'); end if;
  if p.team_format is null then missing := array_append(missing, 'team_format'); end if;
  if nullif(btrim(p.schedule_notes), '') is null
     and not exists (select 1 from public.recurring_meetings m where m.profile_id = p.id) then
    missing := array_append(missing, 'meeting_schedule');
  end if;
  return missing;
end;
$$;

revoke execute on all functions in schema private from public, anon;
