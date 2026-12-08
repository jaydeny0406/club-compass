-- Product request (2026-12-07): every time of day is in 5-minute steps (decision 011).
-- The app's time picker only offers these; the checks keep every other writer to the same rule.

-- Existing off-step times: start rounds down and end rounds up, so the whole meeting or event is
-- still covered. Nothing rounds past 11:55 PM.
update public.recurring_meetings
set start_time = least(start_time - make_interval(secs => (extract(epoch from start_time) % 300)::double precision), time '23:50'),
    end_time = case
      when end_time > time '23:55' then time '23:55'
      else end_time + make_interval(secs => ((300 - extract(epoch from end_time) % 300) % 300)::double precision)
    end
where extract(epoch from start_time) % 300 <> 0 or extract(epoch from end_time) % 300 <> 0;

update public.activity_events
set starts_at = starts_at - make_interval(secs => (extract(epoch from starts_at) % 300)::double precision),
    ends_at = ends_at + make_interval(secs => ((300 - extract(epoch from ends_at) % 300) % 300)::double precision)
where extract(epoch from starts_at) % 300 <> 0 or extract(epoch from ends_at) % 300 <> 0;

alter table public.recurring_meetings add constraint meetings_five_minute_steps check (
  (start_time is null or extract(epoch from start_time) % 300 = 0)
  and (end_time is null or extract(epoch from end_time) % 300 = 0));

-- UTC instants work too: every time zone offset in use is a multiple of 15 minutes.
alter table public.activity_events add constraint events_five_minute_steps check (
  extract(epoch from starts_at) % 300 = 0
  and (ends_at is null or extract(epoch from ends_at) % 300 = 0));
