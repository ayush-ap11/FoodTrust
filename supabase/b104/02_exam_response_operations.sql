-- B10.4: Trusted Server-Side Response Persistence, Progress Restore & Atomic Submission RPCs
-- Run in Supabase SQL Editor AFTER 01_exam_responses.sql.

begin;
set local search_path = pg_catalog, public, ft_exam_private;
set local lock_timeout = '5s';

-- 1. Save / Clear Response & Review Flag (revision-safe, expiry-checked)
create or replace function public.ft_save_exam_response_v1(
  p_session_id uuid,
  p_session_question_id uuid,
  p_selected_option_id text default null,
  p_marked_for_review boolean default false,
  p_revision integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, ft_exam_private
as $$
declare
  v_owner uuid := auth.uid();
  v_session public.ft_exam_sessions%rowtype;
  v_sq public.ft_exam_session_questions%rowtype;
  v_existing public.ft_exam_responses%rowtype;
  v_option_valid boolean := false;
  v_now timestamptz := now();
  v_saved public.ft_exam_responses%rowtype;
begin
  if v_owner is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select * into v_session
  from public.ft_exam_sessions s
  where s.id = p_session_id and s.owner_id = v_owner
  for update;

  if not found then
    raise exception 'SESSION_NOT_FOUND';
  end if;

  if v_session.status <> 'IN_PROGRESS' then
    raise exception 'SESSION_NOT_IN_PROGRESS';
  end if;

  if v_session.expires_at is not null and v_session.expires_at <= v_now then
    update public.ft_exam_sessions
    set status = 'EXPIRED', updated_at = v_now
    where id = p_session_id and owner_id = v_owner;
    raise exception 'SESSION_EXPIRED';
  end if;

  select * into v_sq
  from public.ft_exam_session_questions sq
  where sq.id = p_session_question_id
    and sq.session_id = p_session_id
    and sq.owner_id = v_owner;

  if not found then
    raise exception 'INVALID_SESSION_QUESTION';
  end if;

  if p_selected_option_id is not null then
    select exists (
      select 1
      from jsonb_array_elements(v_sq.option_order) as elem
      where elem->>'optionId' = p_selected_option_id
    ) into v_option_valid;

    if not v_option_valid then
      raise exception 'INVALID_OPTION_FOR_QUESTION';
    end if;
  end if;

  select * into v_existing
  from public.ft_exam_responses r
  where r.session_id = p_session_id
    and r.session_question_id = p_session_question_id;

  if found and coalesce(p_revision, 1) < v_existing.revision then
    -- Ignore stale out-of-order revision without failing client
    return jsonb_build_object(
      'accepted', false,
      'stale', true,
      'revision', v_existing.revision,
      'server_now', v_now
    );
  end if;

  insert into public.ft_exam_responses (
    session_id,
    owner_id,
    session_question_id,
    question_id,
    selected_option_id,
    marked_for_review,
    revision,
    answered_at,
    updated_at
  ) values (
    p_session_id,
    v_owner,
    p_session_question_id,
    v_sq.question_id,
    p_selected_option_id,
    coalesce(p_marked_for_review, false),
    greatest(coalesce(p_revision, 1), 1),
    case when p_selected_option_id is not null then v_now else null end,
    v_now
  )
  on conflict (session_id, session_question_id) do update set
    selected_option_id = excluded.selected_option_id,
    marked_for_review = excluded.marked_for_review,
    revision = greatest(ft_exam_responses.revision + 1, excluded.revision),
    answered_at = case when excluded.selected_option_id is not null then v_now else null end,
    updated_at = v_now
  returning * into v_saved;

  return jsonb_build_object(
    'accepted', true,
    'stale', false,
    'session_question_id', v_saved.session_question_id,
    'selected_option_id', v_saved.selected_option_id,
    'marked_for_review', v_saved.marked_for_review,
    'revision', v_saved.revision,
    'server_now', v_now
  );
end;
$$;

-- 2. Restore Candidate Progress & Server Clock
create or replace function public.ft_get_exam_progress_v1(
  p_session_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, ft_exam_private
as $$
declare
  v_owner uuid := auth.uid();
  v_session public.ft_exam_sessions%rowtype;
  v_now timestamptz := now();
  v_responses jsonb := '[]'::jsonb;
begin
  if v_owner is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select * into v_session
  from public.ft_exam_sessions s
  where s.id = p_session_id and s.owner_id = v_owner;

  if not found then
    raise exception 'SESSION_NOT_FOUND';
  end if;

  if v_session.status = 'IN_PROGRESS' and v_session.expires_at is not null and v_session.expires_at <= v_now then
    update public.ft_exam_sessions
    set status = 'EXPIRED', updated_at = v_now
    where id = p_session_id and owner_id = v_owner
    returning * into v_session;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'session_question_id', r.session_question_id,
        'selected_option_id', r.selected_option_id,
        'marked_for_review', r.marked_for_review,
        'revision', r.revision,
        'updated_at', r.updated_at
      )
    ),
    '[]'::jsonb
  ) into v_responses
  from public.ft_exam_responses r
  where r.session_id = p_session_id and r.owner_id = v_owner;

  return jsonb_build_object(
    'server_now', v_now,
    'status', v_session.status,
    'started_at', v_session.started_at,
    'expires_at', v_session.expires_at,
    'submitted_at', v_session.submitted_at,
    'responses', v_responses
  );
end;
$$;

-- 3. Atomic & Idempotent Examination Submission / Expiry Resolution
create or replace function public.ft_submit_exam_session_v1(
  p_session_id uuid,
  p_is_auto_expiry boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, ft_exam_private
as $$
declare
  v_owner uuid := auth.uid();
  v_session public.ft_exam_sessions%rowtype;
  v_now timestamptz := now();
  v_answered integer := 0;
  v_marked integer := 0;
  v_target_status text;
begin
  if v_owner is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select * into v_session
  from public.ft_exam_sessions s
  where s.id = p_session_id and s.owner_id = v_owner
  for update;

  if not found then
    raise exception 'SESSION_NOT_FOUND';
  end if;

  if v_session.status in ('SUBMITTED', 'EXPIRED', 'EVALUATED', 'UNDER_REVIEW') then
    -- Idempotent return of terminal state
    select
      count(*) filter (where r.selected_option_id is not null),
      count(*) filter (where r.marked_for_review = true)
    into v_answered, v_marked
    from public.ft_exam_responses r
    where r.session_id = p_session_id and r.owner_id = v_owner;

    return jsonb_build_object(
      'status', v_session.status,
      'submitted_at', coalesce(v_session.submitted_at, v_session.updated_at),
      'total_questions', v_session.total_questions,
      'answered_count', v_answered,
      'unanswered_count', greatest(v_session.total_questions - v_answered, 0),
      'marked_count', v_marked,
      'is_practice_only', v_session.is_practice_only,
      'server_now', v_now
    );
  end if;

  if v_session.status <> 'IN_PROGRESS' then
    raise exception 'SESSION_NOT_IN_PROGRESS';
  end if;

  v_target_status := case
    when (v_session.expires_at is not null and v_session.expires_at <= v_now) or coalesce(p_is_auto_expiry, false)
      then 'EXPIRED'
    else 'SUBMITTED'
  end;

  update public.ft_exam_sessions
  set
    status = v_target_status,
    submitted_at = v_now,
    updated_at = v_now
  where id = p_session_id and owner_id = v_owner
  returning * into v_session;

  select
    count(*) filter (where r.selected_option_id is not null),
    count(*) filter (where r.marked_for_review = true)
  into v_answered, v_marked
  from public.ft_exam_responses r
  where r.session_id = p_session_id and r.owner_id = v_owner;

  return jsonb_build_object(
    'status', v_session.status,
    'submitted_at', v_session.submitted_at,
    'total_questions', v_session.total_questions,
    'answered_count', v_answered,
    'unanswered_count', greatest(v_session.total_questions - v_answered, 0),
    'marked_count', v_marked,
    'is_practice_only', v_session.is_practice_only,
    'server_now', v_now
  );
end;
$$;

revoke all on function
  public.ft_save_exam_response_v1(uuid, uuid, text, boolean, integer),
  public.ft_get_exam_progress_v1(uuid),
  public.ft_submit_exam_session_v1(uuid, boolean)
from public, anon;

grant execute on function
  public.ft_save_exam_response_v1(uuid, uuid, text, boolean, integer),
  public.ft_get_exam_progress_v1(uuid),
  public.ft_submit_exam_session_v1(uuid, boolean)
to authenticated;

commit;
