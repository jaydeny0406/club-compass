begin;
alter table public.activity_profiles add column tags text[],
 add column image_url text,
 add column full_description text,
 add column student_actions text,
 add column typical_session text,
 add column goals text,
 add column student_fit text,
 add column orientations text[],
 add column join_method text,
 add column rolling_join text,
 add column late_join_allowed text,
 add column october_join_allowed text,
 add column beginner_friendly text,
 add column grade_levels text[],
 add column prerequisites text,
 add column course_prerequisites text,
 add column experience_required text,
 add column experience_recommended text,
 add column joining_instructions text,
 add column capacity numeric,
 add column current_count numeric,
 add column signup_url text,
 add column commitment_precision text,
 add column weekly_hours_min numeric,
 add column weekly_hours_typical numeric,
 add column weekly_hours_max numeric,
 add column outside_work text,
 add column weekend text,
 add column evening text,
 add column travel text,
 add column overnight text,
 add column seasonal_changes text,
 add column busy_period_notes text,
 add column major_events_per_year numeric,
 add column schedule_precision text,
 add column schedule_notes text,
 add column official_contact_name text,
 add column official_contact_email text,
 add column contact_method text,
 add column student_leaders text,
 add column questions_instructions text,
 add column next_meeting_instructions text,
 add column website_url text,
 add column social_links text[],
 add column cost_precision text,
 add column dues_amount numeric,
 add column additional_cost_amount numeric,
 add column currency text,
 add column cost_notes text,
 add column equipment text,
 add column transport_expectations text,
 add column fundraising_expectations text,
 add column other_notes text,
 add column updated_by uuid references public.user_profiles(id),
 add column version integer not null default 1;
create table public.categories (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id),
 name text not null check(char_length(name) between 1 and 100), slug text not null,
 color_key text not null default 'teal' check(color_key in ('teal','amber','violet','blue','green','rose','slate','orange')),
 is_active boolean not null default true, created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(school_id,id),unique(school_id,slug)
);
create table public.activity_categories (
 school_id uuid not null,activity_profile_id uuid not null,category_id uuid not null,is_primary boolean not null default false,
 primary key(activity_profile_id,category_id),
 foreign key(school_id,activity_profile_id) references public.activity_profiles(school_id,id) on delete cascade,
 foreign key(school_id,category_id) references public.categories(school_id,id)
);
create unique index activity_one_primary_category on public.activity_categories(activity_profile_id) where is_primary;
create table public.activity_drafts (
 activity_profile_id uuid primary key,school_id uuid not null,activity_id uuid not null,
 body jsonb not null check(jsonb_typeof(body)='object' and octet_length(body::text)<=200000),
 version integer not null default 1,review_status public.profile_status not null default 'DRAFT',
 revision_note text,updated_by uuid references public.user_profiles(id),updated_at timestamptz not null default now(),
 foreign key(school_id,activity_profile_id) references public.activity_profiles(school_id,id) on delete cascade,
 foreign key(school_id,activity_id) references public.activities(school_id,id)
);
create index drafts_school_status on public.activity_drafts(school_id,review_status);
alter table public.categories enable row level security;
alter table public.activity_categories enable row level security;
alter table public.activity_drafts enable row level security;
create policy category_read on public.categories for select to authenticated using(private.has_role(school_id,array['STUDENT','STAFF','ADMIN']::public.app_role[]));
create policy activity_category_read on public.activity_categories for select to authenticated using(exists(select 1 from public.activity_profiles p where p.id=activity_profile_id));
create policy drafts_read on public.activity_drafts for select to authenticated using(private.can_edit_activity(school_id,activity_id));
revoke all on public.categories,public.activity_categories,public.activity_drafts from anon,authenticated;
grant select on public.categories,public.activity_categories,public.activity_drafts to authenticated;
-- Publication and versioning must not be bypassed by direct REST updates.
revoke update(official_name) on public.activities from authenticated;
revoke update(short_description) on public.activity_profiles from authenticated;

create function private.draft_defaults() returns jsonb language sql immutable set search_path='' as $fn$ select '{"official_name":"","short_name":"","activity_type_id":"","primary_category_id":"","category_ids":[],"tags":[],"is_active":true,"image_url":"","short_description":"","full_description":"","student_actions":"","typical_session":"","goals":"","student_fit":"","orientations":[],"join_method":"","rolling_join":"","late_join_allowed":"","october_join_allowed":"","beginner_friendly":"","grade_levels":[],"prerequisites":"","course_prerequisites":"","experience_required":"","experience_recommended":"","joining_instructions":"","capacity":null,"current_count":null,"signup_url":"","commitment_precision":"","weekly_hours_min":null,"weekly_hours_typical":null,"weekly_hours_max":null,"outside_work":"","weekend":"","evening":"","travel":"","overnight":"","seasonal_changes":"","busy_period_notes":"","major_events_per_year":null,"schedule_precision":"","schedule_notes":"","official_contact_name":"","official_contact_email":"","contact_method":"","student_leaders":"","questions_instructions":"","next_meeting_instructions":"","website_url":"","social_links":[],"cost_precision":"","dues_amount":null,"additional_cost_amount":null,"currency":"","cost_notes":"","equipment":"","transport_expectations":"","fundraising_expectations":"","other_notes":""}'::jsonb; $fn$;
create function private.validate_schedule_draft(b jsonb,target_school uuid) returns void language plpgsql set search_path='' as $fn$ begin return; end; $fn$;
create function private.schedule_publication_issues(b jsonb,profile_id uuid) returns text[] language sql stable set search_path='' as $fn$ select array[]::text[]; $fn$;
create function private.publish_schedule(b jsonb,profile_id uuid,target_school uuid) returns void language plpgsql set search_path='' as $fn$ begin return; end; $fn$;

create function private.validate_activity_draft(b jsonb,target_school uuid) returns void
language plpgsql security definer set search_path='' as $fn$
declare f jsonb; value jsonb; item jsonb; allowed text[]; kind text; key text;
begin
 if jsonb_typeof(b)<>'object' or octet_length(b::text)>200000 then raise exception 'Invalid draft' using errcode='22023'; end if;
 select array_agg(v->>'key') into allowed from jsonb_array_elements('[{"key":"official_name","label":"Official activity name","step":0,"kind":"text","required":true},{"key":"short_name","label":"Short or common name","step":0,"kind":"text"},{"key":"activity_type_id","label":"Activity type","step":0,"kind":"type","required":true},{"key":"primary_category_id","label":"Primary category","step":0,"kind":"category","required":true},{"key":"category_ids","label":"Additional categories","step":0,"kind":"categories"},{"key":"tags","label":"Tags / keywords","step":0,"kind":"tags"},{"key":"is_active","label":"Activity is active","step":0,"kind":"boolean"},{"key":"image_url","label":"Approved image or logo URL","step":0,"kind":"url"},{"key":"short_description","label":"One-sentence summary","step":1,"kind":"text","required":true},{"key":"full_description","label":"Full description","step":1,"kind":"textarea","required":true},{"key":"student_actions","label":"What do students actually do?","step":1,"kind":"textarea","required":true},{"key":"typical_session","label":"What is a typical meeting like?","step":1,"kind":"textarea"},{"key":"goals","label":"Goals and outcomes","step":1,"kind":"textarea"},{"key":"student_fit","label":"Who might enjoy this activity?","step":1,"kind":"textarea"},{"key":"orientations","label":"Activity focus","step":1,"kind":"multi","options":["ACADEMIC","CREATIVE","SERVICE","RECREATIONAL","COMPETITIVE","MIXED"]},{"key":"join_method","label":"How students join","step":2,"kind":"select","options":["OPEN","APPLICATION","TRYOUT","AUDITION","INVITATION","COURSE_BASED","OTHER"],"required":true},{"key":"rolling_join","label":"Can students join at any time?","step":2,"kind":"choice"},{"key":"late_join_allowed","label":"Can students join after the year begins?","step":2,"kind":"choice"},{"key":"october_join_allowed","label":"Can students join in October?","step":2,"kind":"choice"},{"key":"beginner_friendly","label":"Is this beginner friendly?","step":2,"kind":"choice"},{"key":"grade_levels","label":"Eligible grades","step":2,"kind":"multi","options":["9","10","11","12"]},{"key":"prerequisites","label":"Prerequisites","step":2,"kind":"textarea"},{"key":"course_prerequisites","label":"Course prerequisites","step":2,"kind":"textarea"},{"key":"experience_required","label":"Required experience","step":2,"kind":"textarea","required":true},{"key":"experience_recommended","label":"Recommended experience","step":2,"kind":"textarea"},{"key":"joining_instructions","label":"Steps to join","step":2,"kind":"textarea","required":true},{"key":"capacity","label":"Maximum participants","step":2,"kind":"integer"},{"key":"current_count","label":"Approximate current participants","step":2,"kind":"integer"},{"key":"signup_url","label":"Approved signup URL","step":2,"kind":"url"},{"key":"commitment_precision","label":"Time commitment","step":3,"kind":"select","options":["KNOWN","VARIES"],"required":true},{"key":"weekly_hours_min","label":"Minimum weekly hours","step":3,"kind":"number"},{"key":"weekly_hours_typical","label":"Typical weekly hours","step":3,"kind":"number"},{"key":"weekly_hours_max","label":"Maximum weekly hours","step":3,"kind":"number"},{"key":"outside_work","label":"Work outside meetings?","step":3,"kind":"choice"},{"key":"weekend","label":"Weekend commitment?","step":3,"kind":"choice"},{"key":"evening","label":"Evening commitment?","step":3,"kind":"choice"},{"key":"travel","label":"Travel required?","step":3,"kind":"choice"},{"key":"overnight","label":"Overnight travel possible?","step":3,"kind":"choice"},{"key":"seasonal_changes","label":"Does commitment change by season?","step":3,"kind":"choice"},{"key":"busy_period_notes","label":"Explain variable commitment / busy periods","step":3,"kind":"textarea"},{"key":"major_events_per_year","label":"Major events per year","step":3,"kind":"integer"},{"key":"schedule_precision","label":"How predictable is the schedule?","step":4,"kind":"select","options":["EXACT","APPROXIMATE","VARIES"],"required":true},{"key":"schedule_notes","label":"Schedule explanation / where to confirm","step":4,"kind":"textarea"},{"key":"official_contact_name","label":"Teacher, coach or sponsor name(s)","step":6,"kind":"textarea","required":true},{"key":"official_contact_email","label":"Official school contact email","step":6,"kind":"email"},{"key":"contact_method","label":"Other official contact method","step":6,"kind":"textarea"},{"key":"student_leaders","label":"Approved student leaders and titles","step":6,"kind":"textarea"},{"key":"questions_instructions","label":"How should students ask questions?","step":6,"kind":"textarea"},{"key":"next_meeting_instructions","label":"Where should students go for the next meeting?","step":6,"kind":"textarea"},{"key":"website_url","label":"Activity website","step":6,"kind":"url"},{"key":"social_links","label":"Approved social media URLs","step":6,"kind":"links"},{"key":"cost_precision","label":"Costs","step":7,"kind":"select","options":["KNOWN","VARIES","NOT_APPLICABLE"]},{"key":"dues_amount","label":"Participation fee / dues","step":7,"kind":"number"},{"key":"additional_cost_amount","label":"Estimated additional costs","step":7,"kind":"number"},{"key":"currency","label":"Currency","step":7,"kind":"select","options":["USD","CAD","GBP","EUR","OTHER"]},{"key":"cost_notes","label":"Cost details","step":7,"kind":"textarea"},{"key":"equipment","label":"Equipment, materials or uniform","step":7,"kind":"textarea"},{"key":"transport_expectations","label":"Transportation expectations","step":7,"kind":"textarea"},{"key":"fundraising_expectations","label":"Fundraising expectations","step":7,"kind":"textarea"},{"key":"other_notes","label":"Other practical details","step":7,"kind":"textarea"}]'::jsonb) v;
 allowed=allowed||array['meetings','events','join_window_start','join_window_end','join_deadline'];
 if exists(select 1 from jsonb_object_keys(b) k where not k=any(allowed)) then raise exception 'Unknown draft field' using errcode='22023'; end if;
 for f in select * from jsonb_array_elements('[{"key":"official_name","label":"Official activity name","step":0,"kind":"text","required":true},{"key":"short_name","label":"Short or common name","step":0,"kind":"text"},{"key":"activity_type_id","label":"Activity type","step":0,"kind":"type","required":true},{"key":"primary_category_id","label":"Primary category","step":0,"kind":"category","required":true},{"key":"category_ids","label":"Additional categories","step":0,"kind":"categories"},{"key":"tags","label":"Tags / keywords","step":0,"kind":"tags"},{"key":"is_active","label":"Activity is active","step":0,"kind":"boolean"},{"key":"image_url","label":"Approved image or logo URL","step":0,"kind":"url"},{"key":"short_description","label":"One-sentence summary","step":1,"kind":"text","required":true},{"key":"full_description","label":"Full description","step":1,"kind":"textarea","required":true},{"key":"student_actions","label":"What do students actually do?","step":1,"kind":"textarea","required":true},{"key":"typical_session","label":"What is a typical meeting like?","step":1,"kind":"textarea"},{"key":"goals","label":"Goals and outcomes","step":1,"kind":"textarea"},{"key":"student_fit","label":"Who might enjoy this activity?","step":1,"kind":"textarea"},{"key":"orientations","label":"Activity focus","step":1,"kind":"multi","options":["ACADEMIC","CREATIVE","SERVICE","RECREATIONAL","COMPETITIVE","MIXED"]},{"key":"join_method","label":"How students join","step":2,"kind":"select","options":["OPEN","APPLICATION","TRYOUT","AUDITION","INVITATION","COURSE_BASED","OTHER"],"required":true},{"key":"rolling_join","label":"Can students join at any time?","step":2,"kind":"choice"},{"key":"late_join_allowed","label":"Can students join after the year begins?","step":2,"kind":"choice"},{"key":"october_join_allowed","label":"Can students join in October?","step":2,"kind":"choice"},{"key":"beginner_friendly","label":"Is this beginner friendly?","step":2,"kind":"choice"},{"key":"grade_levels","label":"Eligible grades","step":2,"kind":"multi","options":["9","10","11","12"]},{"key":"prerequisites","label":"Prerequisites","step":2,"kind":"textarea"},{"key":"course_prerequisites","label":"Course prerequisites","step":2,"kind":"textarea"},{"key":"experience_required","label":"Required experience","step":2,"kind":"textarea","required":true},{"key":"experience_recommended","label":"Recommended experience","step":2,"kind":"textarea"},{"key":"joining_instructions","label":"Steps to join","step":2,"kind":"textarea","required":true},{"key":"capacity","label":"Maximum participants","step":2,"kind":"integer"},{"key":"current_count","label":"Approximate current participants","step":2,"kind":"integer"},{"key":"signup_url","label":"Approved signup URL","step":2,"kind":"url"},{"key":"commitment_precision","label":"Time commitment","step":3,"kind":"select","options":["KNOWN","VARIES"],"required":true},{"key":"weekly_hours_min","label":"Minimum weekly hours","step":3,"kind":"number"},{"key":"weekly_hours_typical","label":"Typical weekly hours","step":3,"kind":"number"},{"key":"weekly_hours_max","label":"Maximum weekly hours","step":3,"kind":"number"},{"key":"outside_work","label":"Work outside meetings?","step":3,"kind":"choice"},{"key":"weekend","label":"Weekend commitment?","step":3,"kind":"choice"},{"key":"evening","label":"Evening commitment?","step":3,"kind":"choice"},{"key":"travel","label":"Travel required?","step":3,"kind":"choice"},{"key":"overnight","label":"Overnight travel possible?","step":3,"kind":"choice"},{"key":"seasonal_changes","label":"Does commitment change by season?","step":3,"kind":"choice"},{"key":"busy_period_notes","label":"Explain variable commitment / busy periods","step":3,"kind":"textarea"},{"key":"major_events_per_year","label":"Major events per year","step":3,"kind":"integer"},{"key":"schedule_precision","label":"How predictable is the schedule?","step":4,"kind":"select","options":["EXACT","APPROXIMATE","VARIES"],"required":true},{"key":"schedule_notes","label":"Schedule explanation / where to confirm","step":4,"kind":"textarea"},{"key":"official_contact_name","label":"Teacher, coach or sponsor name(s)","step":6,"kind":"textarea","required":true},{"key":"official_contact_email","label":"Official school contact email","step":6,"kind":"email"},{"key":"contact_method","label":"Other official contact method","step":6,"kind":"textarea"},{"key":"student_leaders","label":"Approved student leaders and titles","step":6,"kind":"textarea"},{"key":"questions_instructions","label":"How should students ask questions?","step":6,"kind":"textarea"},{"key":"next_meeting_instructions","label":"Where should students go for the next meeting?","step":6,"kind":"textarea"},{"key":"website_url","label":"Activity website","step":6,"kind":"url"},{"key":"social_links","label":"Approved social media URLs","step":6,"kind":"links"},{"key":"cost_precision","label":"Costs","step":7,"kind":"select","options":["KNOWN","VARIES","NOT_APPLICABLE"]},{"key":"dues_amount","label":"Participation fee / dues","step":7,"kind":"number"},{"key":"additional_cost_amount","label":"Estimated additional costs","step":7,"kind":"number"},{"key":"currency","label":"Currency","step":7,"kind":"select","options":["USD","CAD","GBP","EUR","OTHER"]},{"key":"cost_notes","label":"Cost details","step":7,"kind":"textarea"},{"key":"equipment","label":"Equipment, materials or uniform","step":7,"kind":"textarea"},{"key":"transport_expectations","label":"Transportation expectations","step":7,"kind":"textarea"},{"key":"fundraising_expectations","label":"Fundraising expectations","step":7,"kind":"textarea"},{"key":"other_notes","label":"Other practical details","step":7,"kind":"textarea"}]'::jsonb) loop
 key=f->>'key';kind=f->>'kind';value=b->key;
 if value is null or value='null'::jsonb then continue; end if;
 if kind in ('number','integer') then
   if jsonb_typeof(value)<>'number' then raise exception 'Invalid number: %',key using errcode='22023'; end if;
   if (value::text)::numeric<0 or (value::text)::numeric>100000 or (kind='integer' and mod((value::text)::numeric,1)<>0) then raise exception 'Number out of range: %',key using errcode='22023'; end if;
 elsif kind='boolean' then
   if jsonb_typeof(value)<>'boolean' then raise exception 'Invalid boolean' using errcode='22023'; end if;
 elsif kind in ('categories','tags','links','multi') then
   if jsonb_typeof(value)<>'array' or jsonb_array_length(value)>30 then raise exception 'Invalid list: %',key using errcode='22023'; end if;
   for item in select * from jsonb_array_elements(value) loop
     if jsonb_typeof(item)<>'string' or char_length(item#>>'{}')>2000 then raise exception 'Invalid list value' using errcode='22023'; end if;
     if kind='multi' and not (f->'options') ? (item#>>'{}') then raise exception 'Invalid choice' using errcode='22023'; end if;
     if kind='categories' and not exists(select 1 from public.categories c where c.school_id=target_school and c.id=(item#>>'{}')::uuid and c.is_active) then raise exception 'Category unavailable' using errcode='22023'; end if;
     if kind='links' and ((item#>>'{}') !~ '^https://[^ /]+' or (item#>>'{}') ~ '^https://[^/]*@') then raise exception 'Use HTTPS links' using errcode='22023'; end if;
   end loop;
 else
   if jsonb_typeof(value)<>'string' or char_length(b->>key)>(case when key='short_description' then 500 else 12000 end) then raise exception 'Invalid text: %',key using errcode='22023'; end if;
   if coalesce(b->>key,'')='' then continue; end if;
   if kind='select' and not (f->'options') ? (b->>key) then raise exception 'Invalid choice' using errcode='22023'; end if;
   if kind='choice' and not (b->>key)=any(array['YES','NO','VARIES','NOT_APPLICABLE']) then raise exception 'Invalid answer' using errcode='22023'; end if;
   if kind='url' and ((b->>key) !~ '^https://[^ /]+' or (b->>key) ~ '^https://[^/]*@') then raise exception 'Use HTTPS links' using errcode='22023'; end if;
   if kind='email' and (b->>key) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Invalid contact email' using errcode='22023'; end if;
   if kind='type' and not exists(select 1 from public.activity_types t where t.school_id=target_school and t.id=(b->>key)::uuid and t.is_active) then raise exception 'Activity type unavailable' using errcode='22023'; end if;
   if kind='category' and not exists(select 1 from public.categories c where c.school_id=target_school and c.id=(b->>key)::uuid and c.is_active) then raise exception 'Category unavailable' using errcode='22023'; end if;
 end if;
 end loop;
 perform private.validate_schedule_draft(b,target_school);
end; $fn$;

create function private.activity_publication_issues(b jsonb,profile_id uuid) returns text[]
language plpgsql stable security definer set search_path='' as $fn$
declare issues text[]=array[]::text[]; lo numeric; typical numeric; hi numeric;
begin
 if nullif(trim(b->>'official_name'),'') is null then issues=array_append(issues,'Official activity name'); end if;
 if nullif(trim(b->>'activity_type_id'),'') is null then issues=array_append(issues,'Activity type'); end if;
 if nullif(trim(b->>'primary_category_id'),'') is null then issues=array_append(issues,'Primary category'); end if;
 if nullif(trim(b->>'short_description'),'') is null then issues=array_append(issues,'One-sentence summary'); end if;
 if nullif(trim(b->>'full_description'),'') is null then issues=array_append(issues,'Full description'); end if;
 if nullif(trim(b->>'student_actions'),'') is null then issues=array_append(issues,'What do students actually do?'); end if;
 if nullif(trim(b->>'join_method'),'') is null then issues=array_append(issues,'How students join'); end if;
 if nullif(trim(b->>'experience_required'),'') is null then issues=array_append(issues,'Required experience'); end if;
 if nullif(trim(b->>'joining_instructions'),'') is null then issues=array_append(issues,'Steps to join'); end if;
 if nullif(trim(b->>'commitment_precision'),'') is null then issues=array_append(issues,'Time commitment'); end if;
 if nullif(trim(b->>'schedule_precision'),'') is null then issues=array_append(issues,'How predictable is the schedule?'); end if;
 if nullif(trim(b->>'official_contact_name'),'') is null then issues=array_append(issues,'Teacher, coach or sponsor name(s)'); end if;
 if char_length(trim(coalesce(b->>'official_name','')))<2 then issues=array_append(issues,'Official activity name');end if;
 if nullif(trim(b->>'official_contact_email'),'') is null and nullif(trim(b->>'contact_method'),'') is null then issues=array_append(issues,'Official contact email or contact method');end if;
 if nullif(b->>'beginner_friendly','') is null then issues=array_append(issues,'Beginner friendliness');end if;
 if b->>'commitment_precision'='KNOWN' and b->>'weekly_hours_typical' is null then issues=array_append(issues,'Typical weekly hours');end if;
 if b->>'commitment_precision'='VARIES' and nullif(trim(b->>'busy_period_notes'),'') is null then issues=array_append(issues,'Variable commitment explanation');end if;
 if nullif(trim(b->>'schedule_notes'),'') is null then issues=array_append(issues,'Schedule explanation');end if;
 lo=(b->>'weekly_hours_min')::numeric;typical=(b->>'weekly_hours_typical')::numeric;hi=(b->>'weekly_hours_max')::numeric;
 if lo>typical or typical>hi or lo>hi then issues=array_append(issues,'Weekly hours must be minimum ≤ typical ≤ maximum');end if;
 if lo>168 or typical>168 or hi>168 then issues=array_append(issues,'Weekly hours cannot exceed 168');end if;
 return issues||private.schedule_publication_issues(b,profile_id);
end; $fn$;

create function private.publish_activity_body(b jsonb,profile_id uuid) returns void
language plpgsql security definer set search_path='' as $fn$
declare p public.activity_profiles; category uuid;
begin
 select * into strict p from public.activity_profiles where id=profile_id;
 update public.activities set official_name=trim(b->>'official_name'),short_name=nullif(b->>'short_name',''),
 activity_type_id=(b->>'activity_type_id')::uuid,is_active=coalesce((b->>'is_active')::boolean,true) where id=p.activity_id;
 update public.activity_profiles set tags=array(select jsonb_array_elements_text(b->'tags')),
 image_url=nullif(b->>'image_url','')::text,
 short_description=nullif(b->>'short_description','')::text,
 full_description=nullif(b->>'full_description','')::text,
 student_actions=nullif(b->>'student_actions','')::text,
 typical_session=nullif(b->>'typical_session','')::text,
 goals=nullif(b->>'goals','')::text,
 student_fit=nullif(b->>'student_fit','')::text,
 orientations=array(select jsonb_array_elements_text(b->'orientations')),
 join_method=nullif(b->>'join_method','')::text,
 rolling_join=nullif(b->>'rolling_join','')::text,
 late_join_allowed=nullif(b->>'late_join_allowed','')::text,
 october_join_allowed=nullif(b->>'october_join_allowed','')::text,
 beginner_friendly=nullif(b->>'beginner_friendly','')::text,
 grade_levels=array(select jsonb_array_elements_text(b->'grade_levels')),
 prerequisites=nullif(b->>'prerequisites','')::text,
 course_prerequisites=nullif(b->>'course_prerequisites','')::text,
 experience_required=nullif(b->>'experience_required','')::text,
 experience_recommended=nullif(b->>'experience_recommended','')::text,
 joining_instructions=nullif(b->>'joining_instructions','')::text,
 capacity=nullif(b->>'capacity','')::numeric,
 current_count=nullif(b->>'current_count','')::numeric,
 signup_url=nullif(b->>'signup_url','')::text,
 commitment_precision=nullif(b->>'commitment_precision','')::text,
 weekly_hours_min=nullif(b->>'weekly_hours_min','')::numeric,
 weekly_hours_typical=nullif(b->>'weekly_hours_typical','')::numeric,
 weekly_hours_max=nullif(b->>'weekly_hours_max','')::numeric,
 outside_work=nullif(b->>'outside_work','')::text,
 weekend=nullif(b->>'weekend','')::text,
 evening=nullif(b->>'evening','')::text,
 travel=nullif(b->>'travel','')::text,
 overnight=nullif(b->>'overnight','')::text,
 seasonal_changes=nullif(b->>'seasonal_changes','')::text,
 busy_period_notes=nullif(b->>'busy_period_notes','')::text,
 major_events_per_year=nullif(b->>'major_events_per_year','')::numeric,
 schedule_precision=nullif(b->>'schedule_precision','')::text,
 schedule_notes=nullif(b->>'schedule_notes','')::text,
 official_contact_name=nullif(b->>'official_contact_name','')::text,
 official_contact_email=nullif(b->>'official_contact_email','')::text,
 contact_method=nullif(b->>'contact_method','')::text,
 student_leaders=nullif(b->>'student_leaders','')::text,
 questions_instructions=nullif(b->>'questions_instructions','')::text,
 next_meeting_instructions=nullif(b->>'next_meeting_instructions','')::text,
 website_url=nullif(b->>'website_url','')::text,
 social_links=array(select jsonb_array_elements_text(b->'social_links')),
 cost_precision=nullif(b->>'cost_precision','')::text,
 dues_amount=nullif(b->>'dues_amount','')::numeric,
 additional_cost_amount=nullif(b->>'additional_cost_amount','')::numeric,
 currency=nullif(b->>'currency','')::text,
 cost_notes=nullif(b->>'cost_notes','')::text,
 equipment=nullif(b->>'equipment','')::text,
 transport_expectations=nullif(b->>'transport_expectations','')::text,
 fundraising_expectations=nullif(b->>'fundraising_expectations','')::text,
 other_notes=nullif(b->>'other_notes','')::text,
 status='PUBLISHED',published_at=now(),last_verified_at=now(),updated_by=auth.uid(),version=version+1 where id=profile_id;
 delete from public.activity_categories where activity_profile_id=profile_id;
 insert into public.activity_categories(school_id,activity_profile_id,category_id,is_primary)
 values(p.school_id,profile_id,(b->>'primary_category_id')::uuid,true);
 for category in select distinct value::uuid from jsonb_array_elements_text(coalesce(b->'category_ids','[]')) where value<>(b->>'primary_category_id') loop
 insert into public.activity_categories values(p.school_id,profile_id,category,false);
 end loop;
 perform private.publish_schedule(b,profile_id,p.school_id);
end; $fn$;

create function public.create_activity(target_school uuid,target_year uuid,activity_name text,type_id uuid)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare aid uuid=gen_random_uuid();pid uuid=gen_random_uuid();b jsonb;
begin
 if not(private.has_role(target_school,array['ADMIN']::public.app_role[]) or
 (private.has_role(target_school,array['STAFF']::public.app_role[]) and exists(select 1 from public.schools where id=target_school and staff_can_create))) then
 raise exception 'Activity creation is not permitted' using errcode='42501';end if;
 if char_length(trim(activity_name)) not between 2 and 160 or not exists(select 1 from public.academic_years where id=target_year and school_id=target_school)
 or not exists(select 1 from public.activity_types where id=type_id and school_id=target_school and is_active) then raise exception 'Check name, year and activity type' using errcode='22023';end if;
 insert into public.activities(id,school_id,activity_type_id,slug,official_name,created_by)
 values(aid,target_school,type_id,coalesce(nullif(trim(both '-' from regexp_replace(lower(activity_name),'[^a-z0-9]+','-','g')),''),'activity')||'-'||replace(aid::text,'-',''),trim(activity_name),auth.uid());
 insert into public.activity_profiles(id,school_id,activity_id,academic_year_id) values(pid,target_school,aid,target_year);
 b=private.draft_defaults()||jsonb_build_object('official_name',trim(activity_name),'activity_type_id',type_id);
 insert into public.activity_drafts(activity_profile_id,school_id,activity_id,body,updated_by) values(pid,target_school,aid,b,auth.uid());
 insert into public.activity_staff(school_id,activity_id,user_id,is_primary) values(target_school,aid,auth.uid(),true);
 return pid;
end; $fn$;

create function public.save_activity_draft(profile_id uuid,expected_version integer,body jsonb)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare d public.activity_drafts;b jsonb;issues text[];live boolean=false;
begin
 select * into d from public.activity_drafts where activity_profile_id=profile_id for update;
 if not found or not private.can_edit_activity(d.school_id,d.activity_id) then raise exception 'Activity is not editable by this account' using errcode='42501';end if;
 if d.version<>expected_version then raise exception 'This draft changed in another tab. Reload before saving.' using errcode='40001';end if;
 b=private.draft_defaults()||body;
 perform private.validate_activity_draft(b,d.school_id);
 issues=private.activity_publication_issues(b,profile_id);
 -- A complete edit of a published profile goes live immediately, per product policy.
 if cardinality(issues)=0 and exists(select 1 from public.activity_profiles where id=profile_id and status='PUBLISHED') then
 perform private.publish_activity_body(b,profile_id);live=true;
 end if;
 update public.activity_drafts set body=b,version=version+1,review_status=case when live then 'PUBLISHED'::public.profile_status else 'DRAFT'::public.profile_status end,
 revision_note=null,updated_by=auth.uid(),updated_at=now() where activity_profile_id=profile_id;
 return jsonb_build_object('version',d.version+1,'live',live,'issues',to_jsonb(issues));
end; $fn$;

create function public.review_activity(profile_id uuid,expected_version integer,decision text,note text default null)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare d public.activity_drafts;issues text[];administrator boolean;can_publish boolean;
begin
 select * into d from public.activity_drafts where activity_profile_id=profile_id for update;
 if not found or not private.can_edit_activity(d.school_id,d.activity_id) then raise exception 'Activity unavailable' using errcode='42501';end if;
 if d.version<>expected_version then raise exception 'This draft changed. Reload before review.' using errcode='40001';end if;
 administrator=private.has_role(d.school_id,array['ADMIN']::public.app_role[]);
 can_publish=administrator or (private.assigned_staff(d.school_id,d.activity_id) and exists(select 1 from public.schools where id=d.school_id and staff_can_publish));
 if decision not in ('SUBMIT','PUBLISH','RETURN') then raise exception 'Invalid review decision' using errcode='22023';end if;
 if decision='PUBLISH' and not can_publish or decision='RETURN' and not administrator then raise exception 'Review permission required' using errcode='42501';end if;
 if decision='RETURN' then
 if nullif(trim(note),'') is null or char_length(note)>2000 then raise exception 'Explain what needs revision' using errcode='22023';end if;
 else
 perform private.validate_activity_draft(d.body,d.school_id);
 issues=private.activity_publication_issues(d.body,profile_id);
 if cardinality(issues)>0 then raise exception 'Complete required fields: %',array_to_string(issues,', ') using errcode='22023';end if;
 end if;
 if decision='PUBLISH' then perform private.publish_activity_body(d.body,profile_id);end if;
 update public.activity_drafts set review_status=case decision when 'SUBMIT' then 'SUBMITTED'::public.profile_status when 'RETURN' then 'NEEDS_REVISION'::public.profile_status else 'PUBLISHED'::public.profile_status end,
 revision_note=case when decision='RETURN' then trim(note) else null end,version=version+1,updated_by=auth.uid(),updated_at=now() where activity_profile_id=profile_id;
 return jsonb_build_object('version',d.version+1,'status',case decision when 'SUBMIT' then 'SUBMITTED' when 'RETURN' then 'NEEDS_REVISION' else 'PUBLISHED' end);
end; $fn$;

-- Preserve existing information; older published fixtures may be completed by staff later.
insert into public.activity_drafts(activity_profile_id,school_id,activity_id,body,review_status)
select p.id,p.school_id,p.activity_id,private.draft_defaults()||jsonb_build_object(
 'official_name',a.official_name,'short_name',coalesce(a.short_name,''),'activity_type_id',a.activity_type_id,
 'short_description',coalesce(p.short_description,''),'is_active',a.is_active),p.status
from public.activity_profiles p join public.activities a on a.id=p.activity_id;
revoke all on all functions in schema private from public,anon,authenticated;
grant execute on function private.has_role(uuid,public.app_role[]),private.assigned_staff(uuid,uuid),private.can_edit_activity(uuid,uuid),private.current_year(uuid,uuid),private.can_read_activity(uuid,uuid) to authenticated;
revoke all on function public.create_activity(uuid,uuid,text,uuid),public.save_activity_draft(uuid,integer,jsonb),public.review_activity(uuid,integer,text,text) from public,anon;
grant execute on function public.create_activity(uuid,uuid,text,uuid),public.save_activity_draft(uuid,integer,jsonb),public.review_activity(uuid,integer,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
