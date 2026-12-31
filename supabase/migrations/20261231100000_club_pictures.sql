-- One picture per club (docs/decisions/017-club-pictures.md). Whoever can see a club can see its
-- picture, and whoever can edit the club can change it. The files are in a private bucket.

create table public.activity_pictures (
  activity_id uuid primary key,
  school_id uuid not null,
  -- Part of the file names. Every new picture gets a new one, so nobody sees an old copy.
  file_key uuid not null unique,
  -- Who ticked that everyone in the picture is allowed to be shown, and when.
  confirmed_by uuid references public.user_profiles (id) on delete set null,
  confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (activity_id, school_id) references public.activities (id, school_id) on delete cascade
);
create index activity_pictures_confirmed_by on public.activity_pictures (confirmed_by);

-- The one who ticks the box is always the one who is signed in, whatever a request says.
create function private.stamp_picture_confirmation() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.file_key <> old.file_key then
    new.confirmed_by := auth.uid();
    new.confirmed_at := now();
  end if;
  return new;
end;
$$;
create trigger confirmation before insert or update on public.activity_pictures
  for each row execute function private.stamp_picture_confirmation();
create trigger touch before update on public.activity_pictures for each row execute function private.touch_row();
create trigger keys before update on public.activity_pictures
  for each row execute function private.prevent_key_changes('activity_id', 'school_id');

alter table public.activity_pictures enable row level security;
create policy activity_pictures_read on public.activity_pictures for select to authenticated
  using ((select private.can_view_activity(activity_id)));
create policy activity_pictures_insert on public.activity_pictures for insert to authenticated
  with check ((select private.can_edit_activity(activity_id)));
create policy activity_pictures_update on public.activity_pictures for update to authenticated
  using ((select private.can_edit_activity(activity_id))) with check ((select private.can_edit_activity(activity_id)));
create policy activity_pictures_delete on public.activity_pictures for delete to authenticated
  using ((select private.can_edit_activity(activity_id)));

revoke all on public.activity_pictures from anon, authenticated;
grant select, delete on public.activity_pictures to authenticated;
grant insert (activity_id, school_id, file_key), update (activity_id, school_id, file_key) on public.activity_pictures to authenticated;

-- ---------------------------------------------------------------------------------------------
-- The files: <club>/<file key>-large.jpg and <club>/<file key>-small.jpg
-- ---------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-pictures', 'club-pictures', false, 1572864, array['image/jpeg']);

/* The club a file belongs to, or null when the name isn't one of ours. */
create function private.picture_activity(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case
    when p_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}-(large|small)\.jpg$'
    then left(p_name, 36)::uuid
  end;
$$;

create policy club_pictures_read on storage.objects for select to authenticated
  using (bucket_id = 'club-pictures' and (select private.can_view_activity(private.picture_activity(name))));
create policy club_pictures_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'club-pictures' and (select private.can_edit_activity(private.picture_activity(name))));
create policy club_pictures_delete on storage.objects for delete to authenticated
  using (bucket_id = 'club-pictures' and (select private.can_edit_activity(private.picture_activity(name))));

revoke all on function private.stamp_picture_confirmation(), private.picture_activity(text) from public, anon, authenticated;
grant execute on function private.picture_activity(text) to authenticated;
