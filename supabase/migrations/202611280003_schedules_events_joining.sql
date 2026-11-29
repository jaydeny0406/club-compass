begin;
alter table public.activity_profiles
 add column join_window_start date, add column join_window_end date, add column join_deadline date,
 add constraint join_window_order check(join_window_end>=join_window_start),
 add constraint join_deadline_order check(join_deadline>=join_window_start);

create table public.recurring_meetings (
 id uuid primary key, school_id uuid not null, activity_profile_id uuid not null,
 title text not null check(char_length(trim(title)) between 1 and 12000),
 weekdays smallint[] not null default '{}',
 start_time time, end_time time, recurrence_type text not null check(recurrence_type in ('WEEKLY','EVERY_OTHER_WEEK','VARIES')),
 start_date date, end_date date, season text, location text,
 attendance_requirement text not null check(attendance_requirement in ('REQUIRED','OPTIONAL')),
 schedule_precision text not null check(schedule_precision in ('EXACT','APPROXIMATE','VARIES')), notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(school_id,activity_profile_id) references public.activity_profiles(school_id,id) on delete cascade,
 check(weekdays<@array[1,2,3,4,5,6,7]::smallint[]),
 check(end_date>=start_date),
 check(recurrence_type='VARIES' or schedule_precision='VARIES' or (cardinality(weekdays)>0 and start_time is not null and end_time>start_time)),
 check((recurrence_type<>'VARIES' and schedule_precision<>'VARIES') or nullif(trim(notes),'') is not null),
 check(recurrence_type<>'EVERY_OTHER_WEEK' or start_date is not null)
);
create index recurring_meetings_profile on public.recurring_meetings(school_id,activity_profile_id);
create table public.activity_events (
 id uuid primary key, school_id uuid not null, activity_profile_id uuid not null,
 title text not null check(char_length(trim(title)) between 1 and 12000),
 event_type text not null check(event_type in ('GAME','MEET','COMPETITION','TOURNAMENT','PERFORMANCE','CONCERT','VOLUNTEER_EVENT','TRYOUT','AUDITION','APPLICATION_DEADLINE','SPECIAL_MEETING','CONFERENCE','OTHER')),
 starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at),
 timezone text not null,
 location text, attendance_requirement text not null check(attendance_requirement in ('REQUIRED','OPTIONAL')),
 status text not null check(status in ('CONFIRMED','TENTATIVE','CANCELLED')),
 description text, external_url text, travel_note text, show_on_calendar boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(school_id,activity_profile_id) references public.activity_profiles(school_id,id) on delete cascade,
 check(external_url is null or (external_url ~ '^https://[^ /]+' and external_url !~ '^https://[^/]*@'))
);
create index activity_events_profile on public.activity_events(school_id,activity_profile_id,starts_at);
alter table public.recurring_meetings enable row level security;
alter table public.activity_events enable row level security;
create policy meeting_read on public.recurring_meetings for select to authenticated
 using(exists(select 1 from public.activity_profiles p where p.id=activity_profile_id and p.school_id=recurring_meetings.school_id));
create policy event_read on public.activity_events for select to authenticated
 using(exists(select 1 from public.activity_profiles p where p.id=activity_profile_id and p.school_id=activity_events.school_id));
revoke all on public.recurring_meetings,public.activity_events from anon,authenticated;
grant select on public.recurring_meetings,public.activity_events to authenticated;
grant all on public.recurring_meetings,public.activity_events to service_role;

-- Resolve a local clock time using the school zone. Try offsets on either side
-- of a possible transition, round-trip them, and select the earlier occurrence.
-- A spring-forward gap has no candidate and returns NULL.
create function private.school_instant(local_value text,zone text) returns timestamptz
language sql stable set search_path='' as $fn$
 with wall as (select nullif(local_value,'')::timestamp as t),
 base as (select t,t at time zone zone as instant from wall),
 offsets as (
 select distinct ((sample at time zone zone)-(sample at time zone 'UTC')) as offset_value,t
 from base cross join lateral (values(instant),(instant-interval '2 days'),(instant+interval '2 days')) o(sample)
 ), candidates as (select (t-offset_value) at time zone 'UTC' as instant,t from offsets)
 select min(instant) from candidates where instant at time zone zone=t
$fn$;

create or replace function private.validate_schedule_draft(b jsonb,target_school uuid) returns void
language plpgsql stable security definer set search_path='' as $fn$
declare list_key text; row_value jsonb; key text; value jsonb; txt text; ids text[]; allowed text[];
begin
 foreach key in array array['join_window_start','join_window_end','join_deadline'] loop
  value=b->key;
  if value is null or value='null'::jsonb or value='""'::jsonb then continue;end if;
  if jsonb_typeof(value)<>'string' or (b->>key)!~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid joining date' using errcode='22023';end if;
  perform (b->>key)::date;
 end loop;
 foreach list_key in array array['meetings','events'] loop
  if not b ? list_key then continue;end if;
  if jsonb_typeof(b->list_key)<>'array' or jsonb_array_length(b->list_key)>100 then raise exception 'Invalid schedule list' using errcode='22023';end if;
  ids=array[]::text[];
  allowed=case list_key when 'meetings' then array['id','title','weekdays','start_time','end_time','recurrence_type','start_date','end_date','season','location','attendance_requirement','schedule_precision','notes']
   else array['id','title','event_type','starts_local','ends_local','location','attendance_requirement','status','description','external_url','travel_note','show_on_calendar'] end;
  for row_value in select * from jsonb_array_elements(b->list_key) loop
   if jsonb_typeof(row_value)<>'object' or exists(select 1 from jsonb_object_keys(row_value) k where not k=any(allowed)) then raise exception 'Unknown schedule field' using errcode='22023';end if;
   if not row_value ? 'id' or (row_value->>'id') is null then raise exception 'Schedule row ID required' using errcode='22023';end if;
   perform (row_value->>'id')::uuid;
   if (row_value->>'id')=any(ids) then raise exception 'Duplicate schedule ID' using errcode='22023';end if;
   ids=array_append(ids,row_value->>'id');
   for key,value in select * from jsonb_each(row_value) loop
    if key='weekdays' then
     if jsonb_typeof(value)<>'array' or jsonb_array_length(value)>7 or exists(select 1 from jsonb_array_elements(value) d where d not in ('"1"','"2"','"3"','"4"','"5"','"6"','"7"')) then raise exception 'Invalid weekdays' using errcode='22023';end if;
    elsif key='show_on_calendar' then
     if jsonb_typeof(value)<>'boolean' then raise exception 'Invalid calendar choice' using errcode='22023';end if;
    else
     if value='null'::jsonb and key in ('start_date','end_date') then continue;end if;
     if jsonb_typeof(value)<>'string' or char_length(row_value->>key)>12000 then raise exception 'Invalid schedule text' using errcode='22023';end if;
     txt=row_value->>key;
     if txt='' then continue;end if;
     if key in ('start_date','end_date') then
      if txt!~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid date' using errcode='22023';end if;perform txt::date;
     elsif key in ('start_time','end_time') then
      if txt!~ '^([01]\d|2[0-3]):[0-5]\d$' then raise exception 'Invalid local time' using errcode='22023';end if;
     elsif key in ('starts_local','ends_local') then
      if txt!~ '^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$' then raise exception 'Invalid local event time' using errcode='22023';end if;perform txt::timestamp;
     elsif key='attendance_requirement' and txt not in ('REQUIRED','OPTIONAL')
       or key='recurrence_type' and txt not in ('WEEKLY','EVERY_OTHER_WEEK','VARIES')
       or key='schedule_precision' and txt not in ('EXACT','APPROXIMATE','VARIES')
       or key='status' and txt not in ('CONFIRMED','TENTATIVE','CANCELLED')
       or key='event_type' and txt not in ('GAME','MEET','COMPETITION','TOURNAMENT','PERFORMANCE','CONCERT','VOLUNTEER_EVENT','TRYOUT','AUDITION','APPLICATION_DEADLINE','SPECIAL_MEETING','CONFERENCE','OTHER')
      then raise exception 'Invalid schedule choice' using errcode='22023';
     elsif key='external_url' and (txt!~ '^https://[^ /]+' or txt~ '^https://[^/]*@') then raise exception 'Use HTTPS event links' using errcode='22023';
     end if;
    end if;
   end loop;
  end loop;
 end loop;
exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
 raise exception 'Invalid schedule date, time or ID' using errcode='22023';
end;$fn$;

create or replace function private.schedule_publication_issues(b jsonb,profile_id uuid) returns text[]
language plpgsql stable security definer set search_path='' as $fn$
declare issues text[]=array[]::text[];m jsonb;e jsonb;zone text;starts timestamptz;ends timestamptz;
begin
 select s.timezone into zone from public.activity_profiles p join public.schools s on s.id=p.school_id where p.id=profile_id;
 if b->>'schedule_precision' in ('EXACT','APPROXIMATE') and not exists(select 1 from jsonb_array_elements(coalesce(b->'meetings','[]')) r where r->>'recurrence_type'<>'VARIES' and r->>'schedule_precision'<>'VARIES') then issues=array_append(issues,'Add a recurring meeting or mark schedule as varies');end if;
 for m in select * from jsonb_array_elements(coalesce(b->'meetings','[]')) loop
  if nullif(trim(m->>'title'),'') is null or nullif(m->>'attendance_requirement','') is null or nullif(m->>'recurrence_type','') is null or nullif(m->>'schedule_precision','') is null then issues=array_append(issues,'Complete meeting title and choices');end if;
  if nullif(m->>'end_date','')::date < nullif(m->>'start_date','')::date then issues=array_append(issues,'Meeting end date is before start date');end if;
  if m->>'recurrence_type'='VARIES' or m->>'schedule_precision'='VARIES' then
   if nullif(trim(m->>'notes'),'') is null then issues=array_append(issues,'Explain variable meeting schedule');end if;
  else
   if coalesce(jsonb_array_length(m->'weekdays'),0)=0 or nullif(m->>'start_time','') is null or nullif(m->>'end_time','') is null or (m->>'end_time')<=(m->>'start_time') then issues=array_append(issues,'Meeting needs weekdays and a positive same-day time range');end if;
  end if;
  if m->>'recurrence_type'='EVERY_OTHER_WEEK' and nullif(m->>'start_date','') is null then issues=array_append(issues,'Alternate-week meeting needs an anchor date');end if;
 end loop;
 for e in select * from jsonb_array_elements(coalesce(b->'events','[]')) loop
  if nullif(trim(e->>'title'),'') is null or nullif(e->>'event_type','') is null or nullif(e->>'attendance_requirement','') is null or nullif(e->>'status','') is null or not e ? 'show_on_calendar' then issues=array_append(issues,'Complete event title and choices');end if;
  starts=private.school_instant(e->>'starts_local',zone);ends=private.school_instant(e->>'ends_local',zone);
  if starts is null or ends is null or ends<=starts then issues=array_append(issues,'Event needs a positive date/time range; avoid nonexistent daylight-saving times');end if;
 end loop;
 if nullif(b->>'join_window_end','')::date<nullif(b->>'join_window_start','')::date then issues=array_append(issues,'Joining window ends before it opens');end if;
 if nullif(b->>'join_deadline','')::date<nullif(b->>'join_window_start','')::date then issues=array_append(issues,'Joining deadline is before the window opens');end if;
 return issues;
end;$fn$;

create or replace function private.publish_schedule(b jsonb,profile_id uuid,target_school uuid) returns void
language plpgsql security definer set search_path='' as $fn$
declare m jsonb;e jsonb;zone text;
begin
 select timezone into strict zone from public.schools where id=target_school;
 update public.activity_profiles set join_window_start=nullif(b->>'join_window_start','')::date,
 join_window_end=nullif(b->>'join_window_end','')::date,join_deadline=nullif(b->>'join_deadline','')::date where id=profile_id;
 -- Atomic replacement of this profile's snapshot; another profile's IDs cannot be reassigned.
 delete from public.recurring_meetings where activity_profile_id=profile_id and school_id=target_school;
 for m in select * from jsonb_array_elements(coalesce(b->'meetings','[]')) loop
 insert into public.recurring_meetings(id,school_id,activity_profile_id,title,weekdays,start_time,end_time,recurrence_type,start_date,end_date,season,location,attendance_requirement,schedule_precision,notes)
 values((m->>'id')::uuid,target_school,profile_id,trim(m->>'title'),array(select distinct v::smallint from jsonb_array_elements_text(m->'weekdays') v order by v::smallint),
 nullif(m->>'start_time','')::time,nullif(m->>'end_time','')::time,m->>'recurrence_type',nullif(m->>'start_date','')::date,nullif(m->>'end_date','')::date,
 nullif(m->>'season',''),nullif(m->>'location',''),m->>'attendance_requirement',m->>'schedule_precision',nullif(m->>'notes',''));
 end loop;
 delete from public.activity_events where activity_profile_id=profile_id and school_id=target_school;
 for e in select * from jsonb_array_elements(coalesce(b->'events','[]')) loop
 insert into public.activity_events(id,school_id,activity_profile_id,title,event_type,starts_at,ends_at,timezone,location,attendance_requirement,status,description,external_url,travel_note,show_on_calendar)
 values((e->>'id')::uuid,target_school,profile_id,trim(e->>'title'),e->>'event_type',private.school_instant(e->>'starts_local',zone),private.school_instant(e->>'ends_local',zone),zone,
 nullif(e->>'location',''),e->>'attendance_requirement',e->>'status',nullif(e->>'description',''),nullif(e->>'external_url',''),nullif(e->>'travel_note',''),(e->>'show_on_calendar')::boolean);
 end loop;
end;$fn$;
revoke all on function private.school_instant(text,text),private.validate_schedule_draft(jsonb,uuid),private.schedule_publication_issues(jsonb,uuid),private.publish_schedule(jsonb,uuid,uuid) from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
