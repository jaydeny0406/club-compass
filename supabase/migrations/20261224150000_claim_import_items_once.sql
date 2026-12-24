-- Hands out exactly as many clubs as asked for.
--
-- The first version chose the batch in a subquery with LIMIT and SKIP LOCKED. Depending on the
-- table's statistics, Postgres may run such a subquery again for every row, and then one call hands
-- out more clubs than it should. A materialized CTE always runs once.
create or replace function public.claim_import_items(p_import_id uuid, p_limit integer) returns setof public.directory_import_items
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.directory_imports d where d.id = p_import_id and private.is_admin(d.school_id)) then
    raise exception 'Only an administrator can import activities.' using errcode = '42501';
  end if;
  return query
    with batch as materialized (
      select n.id from public.directory_import_items n
      where n.import_id = p_import_id
        and (n.status = 'WAITING' or (n.status = 'READING' and n.claimed_at < now() - interval '4 minutes'))
      order by n.position
      limit least(greatest(p_limit, 1), 12)
      for update skip locked)
    update public.directory_import_items i
    set status = 'READING', claimed_at = now(), problem = null,
        attempts = case when i.status = 'READING' then i.attempts + 1 else 1 end
    from batch
    where i.id = batch.id
    returning i.*;
end;
$$;
