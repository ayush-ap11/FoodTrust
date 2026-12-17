-- B08 DEV ONLY: Minimal transactional RPC to retire superseded or removed
-- ft_evidence rows within an assessment without granting broad UPDATE/DELETE privileges.
-- Run once in the DEV project's SQL Editor after B03, B04, and B05 are applied.
begin;
set local search_path = pg_catalog,public;
set local lock_timeout = '5s';

create or replace function public.ft_retire_evidence_v1(
  p_business_id uuid,
  p_assessment_id uuid,
  p_requirement_id text,
  p_keep_local_id text default null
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

  if p_requirement_id is null or btrim(p_requirement_id) = '' then
    raise exception 'p_requirement_id is required';
  end if;

  if not exists (
    select 1
    from public.ft_assessments a
    where a.id = p_assessment_id
      and a.business_id = p_business_id
      and a.owner_id = v_owner
  ) then
    raise exception 'Assessment not found or access denied';
  end if;

  update public.ft_evidence e
  set
    metadata = coalesce(e.metadata, '{}'::jsonb) || jsonb_build_object('superseded', true, 'retired_at', now())
  where e.owner_id = v_owner
    and e.business_id = p_business_id
    and e.assessment_id = p_assessment_id
    and e.requirement_id = p_requirement_id
    and (p_keep_local_id is null or e.local_id is distinct from p_keep_local_id);
end;
$$;

revoke all on function public.ft_retire_evidence_v1(uuid, uuid, text, text) from public, anon;
grant execute on function public.ft_retire_evidence_v1(uuid, uuid, text, text) to authenticated;

commit;
