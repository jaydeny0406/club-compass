begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();

-- Independent fixtures: never rely on (or modify) a developer's demo accounts.
insert into auth.users(id,email,raw_user_meta_data) values
 ('90500000-0000-4000-8000-000000000001','sql-student@example.test','{"role":"ADMIN"}'),
 ('90500000-0000-4000-8000-000000000002','sql-staff@example.test','{}'),
 ('90500000-0000-4000-8000-000000000003','sql-admin@example.test','{}'),
 ('90500000-0000-4000-8000-000000000004','sql-other-admin@example.test','{}'),
 ('90500000-0000-4000-8000-000000000005','sql-suspended@example.test','{}'),
 ('90500000-0000-4000-8000-000000000006','sql-invited@example.test','{}'),
 ('90500000-0000-4000-8000-000000000007','sql-removed@example.test','{}');
insert into schools(id,name,slug,timezone) values
 ('90000000-0000-4000-8000-000000000001','SQL school A','sql-school-a','America/Chicago'),
 ('90000000-0000-4000-8000-000000000002','SQL school B','sql-school-b','America/New_York');
insert into school_memberships(school_id,user_id,role,status,joined_at) values
 ('90000000-0000-4000-8000-000000000001','90500000-0000-4000-8000-000000000001','STUDENT','ACTIVE',now()),
 ('90000000-0000-4000-8000-000000000001','90500000-0000-4000-8000-000000000002','STAFF','ACTIVE',now()),
 ('90000000-0000-4000-8000-000000000001','90500000-0000-4000-8000-000000000003','ADMIN','ACTIVE',now()),
 ('90000000-0000-4000-8000-000000000002','90500000-0000-4000-8000-000000000004','ADMIN','ACTIVE',now()),
 ('90000000-0000-4000-8000-000000000001','90500000-0000-4000-8000-000000000005','STAFF','SUSPENDED',now()),
 ('90000000-0000-4000-8000-000000000001','90500000-0000-4000-8000-000000000006','STAFF','INVITED',null),
 ('90000000-0000-4000-8000-000000000001','90500000-0000-4000-8000-000000000007','STAFF','REMOVED',now());
insert into academic_years(id,school_id,label,starts_on,ends_on,is_current) values
 ('90300000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','Current','2026-08-01','2027-07-31',true),
 ('90300000-0000-4000-8000-000000000002','90000000-0000-4000-8000-000000000002','Current','2026-08-01','2027-07-31',true),
 ('90300000-0000-4000-8000-000000000003','90000000-0000-4000-8000-000000000001','Previous','2025-08-01','2026-07-31',false);
insert into activity_types(id,school_id,code,name) values
 ('90100000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','CLUB','Club'),
 ('90100000-0000-4000-8000-000000000002','90000000-0000-4000-8000-000000000002','CLUB','Club');
insert into activities(id,school_id,activity_type_id,slug,official_name) values
 ('90200000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','90100000-0000-4000-8000-000000000001','assigned','Assigned published'),
 ('90200000-0000-4000-8000-000000000002','90000000-0000-4000-8000-000000000001','90100000-0000-4000-8000-000000000001','unassigned','Unassigned published'),
 ('90200000-0000-4000-8000-000000000003','90000000-0000-4000-8000-000000000001','90100000-0000-4000-8000-000000000001','draft','Assigned draft'),
 ('90200000-0000-4000-8000-000000000004','90000000-0000-4000-8000-000000000001','90100000-0000-4000-8000-000000000001','private','Unassigned draft'),
 ('90200000-0000-4000-8000-000000000005','90000000-0000-4000-8000-000000000002','90100000-0000-4000-8000-000000000002','assigned','Other school published');
insert into activity_profiles(id,school_id,activity_id,academic_year_id,status,published_at) values
 ('90400000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','90200000-0000-4000-8000-000000000001','90300000-0000-4000-8000-000000000001','PUBLISHED',now()),
 ('90400000-0000-4000-8000-000000000002','90000000-0000-4000-8000-000000000001','90200000-0000-4000-8000-000000000002','90300000-0000-4000-8000-000000000001','PUBLISHED',now()),
 ('90400000-0000-4000-8000-000000000003','90000000-0000-4000-8000-000000000001','90200000-0000-4000-8000-000000000003','90300000-0000-4000-8000-000000000001','DRAFT',null),
 ('90400000-0000-4000-8000-000000000004','90000000-0000-4000-8000-000000000001','90200000-0000-4000-8000-000000000004','90300000-0000-4000-8000-000000000001','DRAFT',null),
 ('90400000-0000-4000-8000-000000000005','90000000-0000-4000-8000-000000000002','90200000-0000-4000-8000-000000000005','90300000-0000-4000-8000-000000000002','PUBLISHED',now()),
 ('90400000-0000-4000-8000-000000000006','90000000-0000-4000-8000-000000000001','90200000-0000-4000-8000-000000000001','90300000-0000-4000-8000-000000000003','PUBLISHED',now());
insert into activity_staff(school_id,activity_id,user_id) values
 ('90000000-0000-4000-8000-000000000001','90200000-0000-4000-8000-000000000001','90500000-0000-4000-8000-000000000002'),
 ('90000000-0000-4000-8000-000000000001','90200000-0000-4000-8000-000000000003','90500000-0000-4000-8000-000000000002');


insert into public.categories(id,school_id,name,slug) values
('90600000-0000-4000-8000-000000000001','90000000-0000-4000-8000-000000000001','STEM','stem'),
('90600000-0000-4000-8000-000000000002','90000000-0000-4000-8000-000000000002','Arts','arts');
insert into public.activity_drafts(activity_profile_id,school_id,activity_id,body)
select p.id,p.school_id,p.activity_id,private.draft_defaults()||jsonb_build_object('official_name',a.official_name,'activity_type_id',a.activity_type_id,'short_description',coalesce(p.short_description,''))
from public.activity_profiles p join public.activities a on a.id=p.activity_id where p.school_id::text like '90000000%';
select set_config('test.body','{"official_name":"Complete activity","short_name":"","activity_type_id":"90100000-0000-4000-8000-000000000001","primary_category_id":"90600000-0000-4000-8000-000000000001","category_ids":[],"tags":[],"is_active":true,"image_url":"","short_description":"A complete test activity.","full_description":"Students learn through weekly experiments.","student_actions":"Build, experiment and collaborate.","typical_session":"","goals":"","student_fit":"","orientations":[],"join_method":"OPEN","rolling_join":"","late_join_allowed":"","october_join_allowed":"","beginner_friendly":"YES","grade_levels":[],"prerequisites":"","course_prerequisites":"","experience_required":"No prior experience needed.","experience_recommended":"","joining_instructions":"Email the school sponsor.","capacity":null,"current_count":null,"signup_url":"","commitment_precision":"KNOWN","weekly_hours_min":null,"weekly_hours_typical":2,"weekly_hours_max":null,"outside_work":"","weekend":"","evening":"","travel":"","overnight":"","seasonal_changes":"","busy_period_notes":"","major_events_per_year":null,"schedule_precision":"VARIES","schedule_notes":"Confirm the weekly meeting with the sponsor.","official_contact_name":"Test Sponsor","official_contact_email":"sponsor@example.test","contact_method":"","student_leaders":"","questions_instructions":"","next_meeting_instructions":"","website_url":"","social_links":[],"cost_precision":"","dues_amount":null,"additional_cost_amount":null,"currency":"","cost_notes":"","equipment":"","transport_expectations":"","fundraising_expectations":"","other_notes":""}',true);

set local role anon;
select throws_ok($$select public.create_activity('90000000-0000-4000-8000-000000000001','90300000-0000-4000-8000-000000000001','Attack','90100000-0000-4000-8000-000000000001')$$,'42501',null,'Anonymous creation denied');
reset role;
set local role authenticated;
set local "request.jwt.claims"='{"sub":"90500000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*) from activity_drafts),0::bigint,'Students cannot read private working drafts');
select throws_ok($$select public.save_activity_draft('90400000-0000-4000-8000-000000000003',1,'{}')$$,'42501',null,'Students cannot invoke staff save');
select throws_ok($$select public.create_activity('90000000-0000-4000-8000-000000000001','90300000-0000-4000-8000-000000000001','Attack','90100000-0000-4000-8000-000000000001')$$,'42501',null,'Students cannot create activities');

set local "request.jwt.claims"='{"sub":"90500000-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select count(*) from activity_drafts),3::bigint,'Staff sees only assigned drafts, including assigned history');
select throws_ok($$select public.create_activity('90000000-0000-4000-8000-000000000001','90300000-0000-4000-8000-000000000001','New club','90100000-0000-4000-8000-000000000001')$$,'42501',null,'School policy gates staff creation');
select lives_ok($$select public.save_activity_draft('90400000-0000-4000-8000-000000000003',1,'{"short_description":"Preserved partial description"}')$$,'Assigned staff can save incomplete drafts');
select is((select body->>'short_description' from activity_drafts where activity_profile_id='90400000-0000-4000-8000-000000000003'),'Preserved partial description','Partial description persisted');
select throws_ok($$select public.save_activity_draft('90400000-0000-4000-8000-000000000003',1,'{}')$$,'40001',null,'Stale tab cannot overwrite a newer draft');
select throws_ok($$select public.save_activity_draft('90400000-0000-4000-8000-000000000004',1,'{}')$$,'42501',null,'Unassigned draft cannot be edited');
select throws_ok($$select public.save_activity_draft('90400000-0000-4000-8000-000000000005',1,'{}')$$,'42501',null,'Cross-school draft cannot be edited');
select throws_ok($$select public.save_activity_draft('90400000-0000-4000-8000-000000000003',2,'{"primary_category_id":"90600000-0000-4000-8000-000000000002"}')$$,'22023',null,'Cross-school category rejected inside RPC');
select throws_ok($$select public.save_activity_draft('90400000-0000-4000-8000-000000000003',2,'{"status":"PUBLISHED"}')$$,'22023',null,'Payload cannot smuggle publication status');
select throws_ok($$select public.save_activity_draft('90400000-0000-4000-8000-000000000003',2,'{"signup_url":"javascript:alert(1)"}')$$,'22023',null,'Unsafe link rejected');
select throws_ok($$select public.review_activity('90400000-0000-4000-8000-000000000003',2,'SUBMIT')$$,'22023',null,'Incomplete submission rejected');
select lives_ok($$select public.save_activity_draft('90400000-0000-4000-8000-000000000003',2,current_setting('test.body')::jsonb)$$,'Complete draft saves');
select lives_ok($$select public.review_activity('90400000-0000-4000-8000-000000000003',3,'SUBMIT')$$,'Staff submits complete draft');
select throws_ok($$select public.review_activity('90400000-0000-4000-8000-000000000003',4,'PUBLISH')$$,'42501',null,'First publication requires configured authority');
set local "request.jwt.claims"='{"sub":"90500000-0000-4000-8000-000000000003","role":"authenticated"}';
select lives_ok($$select public.review_activity('90400000-0000-4000-8000-000000000003',4,'RETURN','Please clarify the contact details.')$$,'Admin returns with feedback');
set local "request.jwt.claims"='{"sub":"90500000-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select review_status::text from activity_drafts where activity_profile_id='90400000-0000-4000-8000-000000000003'),'NEEDS_REVISION','Staff can read revision feedback state');
select lives_ok($$select public.save_activity_draft('90400000-0000-4000-8000-000000000003',5,current_setting('test.body')::jsonb)$$,'Staff revises returned draft');
select lives_ok($$select public.review_activity('90400000-0000-4000-8000-000000000003',6,'SUBMIT')$$,'Revised draft can be submitted again');
set local "request.jwt.claims"='{"sub":"90500000-0000-4000-8000-000000000003","role":"authenticated"}';
select lives_ok($$select public.review_activity('90400000-0000-4000-8000-000000000003',7,'PUBLISH')$$,'Admin publishes complete draft');
set local "request.jwt.claims"='{"sub":"90500000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select full_description from activity_profiles where id='90400000-0000-4000-8000-000000000003'),'Students learn through weekly experiments.','Student sees published typed fields');
select is((select count(*) from activity_categories where activity_profile_id='90400000-0000-4000-8000-000000000003'),1::bigint,'Published categories are normalized and readable');
set local "request.jwt.claims"='{"sub":"90500000-0000-4000-8000-000000000002","role":"authenticated"}';
select is((public.save_activity_draft('90400000-0000-4000-8000-000000000003',8,current_setting('test.body')::jsonb||'{"short_description":"Immediate live update"}'))->>'live','true','Valid assigned staff edits go live immediately');
select is((public.save_activity_draft('90400000-0000-4000-8000-000000000003',9,current_setting('test.body')::jsonb||'{"short_description":"Incomplete private edit","full_description":""}'))->>'live','false','Incomplete edit stays private without destroying publication');
set local "request.jwt.claims"='{"sub":"90500000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select short_description from activity_profiles where id='90400000-0000-4000-8000-000000000003'),'Immediate live update','Student retains the last valid publication');
reset role;
update schools set staff_can_create=true where id='90000000-0000-4000-8000-000000000001';
set local role authenticated;
set local "request.jwt.claims"='{"sub":"90500000-0000-4000-8000-000000000002","role":"authenticated"}';
select lives_ok($$select public.create_activity('90000000-0000-4000-8000-000000000001','90300000-0000-4000-8000-000000000001','Created activity','90100000-0000-4000-8000-000000000001')$$,'Staff can create when school enables it');
select is((select count(*) from activity_staff),3::bigint,'Creator assignment added atomically');
select throws_ok($$select public.create_activity('90000000-0000-4000-8000-000000000001','90300000-0000-4000-8000-000000000002','Invalid year','90100000-0000-4000-8000-000000000001')$$,'22023',null,'Creation cannot cross school years');
reset role;
select * from finish();
rollback;
