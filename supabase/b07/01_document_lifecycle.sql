-- B07 DEV ONLY: Minimal transactional RPC to mark a replaced/removed document
-- as superseded in ft_documents without granting broad UPDATE/DELETE privileges.
-- Run once in the DEV project's SQL Editor after B03, B04, and B05 are applied.
begin;
set local search_path = pg_catalog,public;
set local lock_timeout = '5s';

create or replace function public.ft_retire_document_v1(
  p_business_id uuid,
  p_local_document_id text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null then
    raise exception 'Authentication required';
  end if;

  if p_local_document_id is null or btrim(p_local_document_id) = '' then
    raise exception 'p_local_document_id is required';
  end if;

  if not exists (
    select 1
    from public.ft_businesses b
    where b.id = p_business_id
      and b.owner_id = v_owner
  ) then
    raise exception 'Business not found or access denied';
  end if;

  update public.ft_documents d
  set
    client_status = 'REQUIRES_UPDATE',
    metadata = coalesce(d.metadata, '{}'::jsonb) || jsonb_build_object('superseded', true, 'retired_at', now())
  where d.owner_id = v_owner
    and d.business_id = p_business_id
    and d.local_id = p_local_document_id;
end;
$$;

revoke all on function public.ft_retire_document_v1(uuid, text) from public, anon;
grant execute on function public.ft_retire_document_v1(uuid, text) to authenticated;

commit;
