begin;
alter table public.activity_drafts drop constraint activity_drafts_school_id_activity_id_fkey;
alter table public.activity_drafts add constraint activity_drafts_school_id_activity_id_fkey
 foreign key(school_id,activity_id) references public.activities(school_id,id) on delete cascade;
commit;
