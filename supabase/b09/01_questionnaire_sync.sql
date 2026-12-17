-- B09 DEV ONLY: Atomic transactional RPC for synchronizing ft_assessments
-- and ft_answers (including deactivating non-applicable stale answers).
-- Run once in the DEV project's SQL Editor after B03 and B04 are applied.
begin;
set local search_path = pg_catalog,public;
set local lock_timeout = '5s';

create or replace function public.ft_sync_questionnaire_v1(
  p_business_id uuid,
  p_assessment_id uuid,
  p_questionnaire_version text,
  p_state text,
  p_current_question text,
  p_applicable_ids text[],
  p_completed_categories text[],
  p_linked_evidence_ids text[],
  p_completed_at timestamptz,
  p_answers jsonb
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner uuid := auth.uid();
  v_safe_state text;
begin
  if v_owner is null then
    raise exception 'Authentication required';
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

  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'p_answers must be a JSON array';
  end if;

  -- Restrict client-submitted assessment states to valid self-reported states
  v_safe_state := case
    when p_state in ('draft', 'not_started', 'in_progress', 'completed') then p_state
    else 'in_progress'
  end;

  update public.ft_assessments a
  set
    questionnaire_version = p_questionnaire_version,
    state = v_safe_state,
    current_question = p_current_question,
    applicable_ids = coalesce(p_applicable_ids, '{}'),
    completed_categories = coalesce(p_completed_categories, '{}'),
    linked_evidence_ids = coalesce(p_linked_evidence_ids, '{}'),
    completed_at = case when v_safe_state = 'completed' then coalesce(p_completed_at, now()) else null end
  where a.id = p_assessment_id
    and a.business_id = p_business_id
    and a.owner_id = v_owner;

  -- Deactivate previously answered questions that are no longer applicable
  update public.ft_answers ans
  set active = false
  where ans.owner_id = v_owner
    and ans.business_id = p_business_id
    and ans.assessment_id = p_assessment_id
    and ans.active = true
    and not (ans.question_id = any(coalesce(p_applicable_ids, '{}')));

  -- Upsert incoming answers atomically
  insert into public.ft_answers (
    owner_id,
    business_id,
    assessment_id,
    question_id,
    answer,
    question_version,
    answered_at,
    active
  )
  select
    v_owner,
    p_business_id,
    p_assessment_id,
    x.question_id,
    coalesce(x.answer, '{}'::jsonb),
    greatest(1, coalesce(x.question_version, 1)),
    x.answered_at,
    coalesce(x.active, true)
  from jsonb_to_recordset(p_answers) as x(
    question_id text,
    answer jsonb,
    question_version integer,
    answered_at timestamptz,
    active boolean
  )
  where x.question_id is not null and btrim(x.question_id) <> ''
  on conflict (owner_id, business_id, assessment_id, question_id)
  do update set
    answer = excluded.answer,
    question_version = excluded.question_version,
    answered_at = excluded.answered_at,
    active = excluded.active;
end;
$$;

revoke all on function public.ft_sync_questionnaire_v1(uuid, uuid, text, text, text, text[], text[], text[], timestamptz, jsonb) from public, anon;
grant execute on function public.ft_sync_questionnaire_v1(uuid, uuid, text, text, text, text[], text[], text[], timestamptz, jsonb) to authenticated;

commit;
