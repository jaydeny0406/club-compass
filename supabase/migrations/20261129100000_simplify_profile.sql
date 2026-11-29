-- Product feedback (2026-11-29): a shorter questionnaire that staff will actually finish.
-- * Removed questions: goals, ideal student, travel, overnight travel, seasonal change, busy periods,
--   and the whole costs/practical-details section.
-- * "Overall, this activity is…" allows several answers.
-- * Only the essentials are required to publish: main category, one-sentence summary and a
--   schedule (a meeting time or schedule notes). Name and type are already required by the
--   activities table. Everything else is optional.
-- See docs/decisions/008-short-optional-questionnaire.md.

-- ---------------------------------------------------------------------------------------------
-- Multi-select activity style
-- ---------------------------------------------------------------------------------------------
alter table public.activity_profiles add column natures public.activity_nature[] not null default '{}';
update public.activity_profiles set natures = array[nature] where nature is not null;
alter table public.activity_profiles drop column nature;
alter table public.activity_profiles add constraint profiles_natures check (cardinality(natures) <= 6);

-- ---------------------------------------------------------------------------------------------
-- Removed questions
-- ---------------------------------------------------------------------------------------------
alter table public.activity_profiles
  drop column goals,
  drop column ideal_student,
  drop column travel_required,
  drop column overnight_travel,
  drop column seasonal_variation,
  drop column busy_periods,
  drop column has_fees,
  drop column fee_amount,
  drop column fee_notes,
  drop column additional_costs,
  drop column equipment,
  drop column transportation,
  drop column fundraising,
  drop column practical_notes;

grant update (natures) on public.activity_profiles to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Publish requirements: the essentials only. Mirrored in src/lib/activities/questionnaire.ts.
-- ---------------------------------------------------------------------------------------------
create or replace function private.profile_missing_fields(p public.activity_profiles) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare
  missing text[] := '{}';
begin
  if not exists (select 1 from public.activity_categories c where c.activity_id = p.activity_id and c.is_primary) then
    missing := array_append(missing, 'primary_category');
  end if;
  if nullif(btrim(p.summary), '') is null then missing := array_append(missing, 'summary'); end if;
  if nullif(btrim(p.schedule_notes), '') is null
     and not exists (select 1 from public.recurring_meetings m where m.profile_id = p.id) then
    missing := array_append(missing, 'meeting_schedule');
  end if;
  return missing;
end;
$$;

revoke execute on all functions in schema private from public, anon;
