-- "Can students earn service hours?" is a yes or no question (decision 013).
alter table public.activity_profiles
  add constraint profiles_service_hours_yes_no check (service_hours in ('YES', 'NO'));
