-- B10.5 Secure Server-Side Examination Evaluation, Marking & Performance Analysis
-- Prerequisites: B10.1 (01_exam_question_bank.sql), B10.2 (01_exam_sessions.sql), B10.4 (01_exam_responses.sql)

begin;

-- 1. Versioned Marking Configuration
create table if not exists public.ft_exam_marking_configs (
  marking_config_version text primary key,
  marks_per_correct numeric(6,2) not null default 4 check (marks_per_correct > 0),
  marks_per_incorrect numeric(6,2) not null default 0 check (marks_per_incorrect >= 0),
  marks_per_unanswered numeric(6,2) not null default 0 check (marks_per_unanswered >= 0),
  negative_marking_enabled boolean not null default false,
  qualifying_percentage numeric(5,2) not null default 60 check (qualifying_percentage > 0 and qualifying_percentage <= 100),
  maximum_marks numeric(6,2) not null default 100 check (maximum_marks > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.ft_exam_marking_configs (
  marking_config_version,
  marks_per_correct,
  marks_per_incorrect,
  marks_per_unanswered,
  negative_marking_enabled,
  qualifying_percentage,
  maximum_marks,
  active
) values (
  '1.0.0', 4, 0, 0, false, 60, 100, true
)
on conflict (marking_config_version) do nothing;

-- 2. Authoritative Examination Results (one per exam_session_id)
create table if not exists public.ft_exam_results (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  business_id uuid not null,
  assessment_id uuid,
  exam_session_id uuid not null unique references public.ft_exam_sessions(id) on delete restrict,
  bank_version text not null,
  marking_config_version text not null references public.ft_exam_marking_configs(marking_config_version),
  execution_mode text not null check (execution_mode in ('PRODUCTION', 'DEVELOPMENT')),
  total_questions integer not null check (total_questions > 0),
  correct_count integer not null check (correct_count >= 0),
  incorrect_count integer not null check (incorrect_count >= 0),
  unanswered_count integer not null check (unanswered_count >= 0),
  timed_out_count integer not null default 0 check (timed_out_count >= 0),
  marked_count integer not null default 0 check (marked_count >= 0),
  maximum_marks numeric(6,2) not null check (maximum_marks > 0),
  marks_obtained numeric(6,2) not null check (marks_obtained >= 0 and marks_obtained <= maximum_marks),
  percentage numeric(5,2) not null check (percentage >= 0 and percentage <= 100),
  qualifying_percentage numeric(5,2) not null check (qualifying_percentage > 0 and qualifying_percentage <= 100),
  performance_band text not null check (
    performance_band in ('EXCELLENT', 'VERY_GOOD', 'GOOD', 'SATISFACTORY', 'NEEDS_IMPROVEMENT')
  ),
  qualification_status text not null check (
    qualification_status in ('QUALIFIED', 'NEEDS_IMPROVEMENT', 'PENDING_EVALUATION', 'UNDER_REVIEW', 'EVALUATION_FAILED')
  ),
  started_at timestamptz,
  submitted_at timestamptz,
  evaluated_at timestamptz not null default now(),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  evaluation_status text not null default 'EVALUATED' check (
    evaluation_status in ('EVALUATED', 'PENDING_EVALUATION', 'UNDER_REVIEW', 'EVALUATION_FAILED')
  ),
  integrity_status text not null default 'PRACTICE_UNPROCTORED' check (
    integrity_status in ('VERIFIED_HOSTED', 'PRACTICE_UNPROCTORED', 'TIMING_LIMITED', 'UNDER_REVIEW')
  ),
  is_practice_only boolean not null default true,
  constraint ft_exam_results_count_invariant check (correct_count + incorrect_count + unanswered_count = total_questions)
);

create index if not exists ft_exam_results_owner_idx
  on public.ft_exam_results (owner_id, evaluated_at desc);

-- 3. Topic-Wise Performance Breakdown
create table if not exists public.ft_exam_topic_results (
  id uuid primary key default gen_random_uuid(),
  result_id uuid not null references public.ft_exam_results(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete restrict,
  exam_session_id uuid not null references public.ft_exam_sessions(id) on delete restrict,
  topic_id text not null references public.ft_exam_topics(id),
  total_questions integer not null check (total_questions > 0),
  attempted_count integer not null check (attempted_count >= 0),
  correct_count integer not null check (correct_count >= 0),
  incorrect_count integer not null check (incorrect_count >= 0),
  unanswered_count integer not null check (unanswered_count >= 0),
  topic_percentage numeric(5,2) not null check (topic_percentage >= 0 and topic_percentage <= 100),
  constraint ft_exam_topic_results_uq unique (result_id, topic_id),
  constraint ft_exam_topic_results_invariant check (correct_count + incorrect_count + unanswered_count = total_questions)
);

-- 4. Private Per-Question Evaluation Audit (never exposed to mobile client)
create table if not exists ft_exam_private.ft_exam_question_evaluations (
  id uuid primary key default gen_random_uuid(),
  result_id uuid not null references public.ft_exam_results(id) on delete cascade,
  session_id uuid not null references public.ft_exam_sessions(id) on delete cascade,
  session_question_id uuid not null references public.ft_exam_session_questions(id) on delete cascade,
  question_id uuid not null references public.ft_exam_questions(id),
  question_version integer not null,
  selected_option_id text,
  correct_option_id text not null,
  classification text not null check (classification in ('CORRECT', 'INCORRECT', 'UNANSWERED')),
  marks_awarded numeric(6,2) not null check (marks_awarded >= 0),
  marked_for_review boolean not null default false,
  evaluated_at timestamptz not null default now(),
  constraint ft_exam_q_eval_uq unique (result_id, session_question_id)
);

-- RLS & Least-Privilege Grants
alter table public.ft_exam_marking_configs enable row level security;
alter table public.ft_exam_results enable row level security;
alter table public.ft_exam_topic_results enable row level security;
alter table ft_exam_private.ft_exam_question_evaluations enable row level security;

revoke all on table
  public.ft_exam_marking_configs,
  public.ft_exam_results,
  public.ft_exam_topic_results
from anon, authenticated;

revoke all on table
  ft_exam_private.ft_exam_question_evaluations
from anon, authenticated, public;

grant select on public.ft_exam_marking_configs to authenticated;
grant select on public.ft_exam_results to authenticated;
grant select on public.ft_exam_topic_results to authenticated;

drop policy if exists ft_exam_marking_configs_select on public.ft_exam_marking_configs;
create policy ft_exam_marking_configs_select
  on public.ft_exam_marking_configs for select
  to authenticated
  using (active = true);

drop policy if exists ft_exam_results_select_own on public.ft_exam_results;
create policy ft_exam_results_select_own
  on public.ft_exam_results for select
  to authenticated
  using (owner_id = auth.uid());

drop policy if exists ft_exam_topic_results_select_own on public.ft_exam_topic_results;
create policy ft_exam_topic_results_select_own
  on public.ft_exam_topic_results for select
  to authenticated
  using (owner_id = auth.uid());

-- 5. Candidate-safe result payload builder
create or replace function public.ft_get_exam_result_v1(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_res public.ft_exam_results%rowtype;
  v_topics jsonb;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select * into v_res
  from public.ft_exam_results
  where exam_session_id = p_session_id
    and owner_id = v_uid;

  if not found then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'topicId', tr.topic_id,
        'totalQuestions', tr.total_questions,
        'attemptedCount', tr.attempted_count,
        'correctCount', tr.correct_count,
        'incorrectCount', tr.incorrect_count,
        'unansweredCount', tr.unanswered_count,
        'topicPercentage', tr.topic_percentage
      )
      order by tr.topic_percentage asc, tr.topic_id asc
    ),
    '[]'::jsonb
  )
  into v_topics
  from public.ft_exam_topic_results tr
  where tr.result_id = v_res.id
    and tr.owner_id = v_uid;

  return jsonb_build_object(
    'id', v_res.id,
    'ownerId', v_res.owner_id,
    'businessId', v_res.business_id,
    'assessmentId', v_res.assessment_id,
    'examSessionId', v_res.exam_session_id,
    'bankVersion', v_res.bank_version,
    'markingConfigVersion', v_res.marking_config_version,
    'executionMode', v_res.execution_mode,
    'totalQuestions', v_res.total_questions,
    'correctCount', v_res.correct_count,
    'incorrectCount', v_res.incorrect_count,
    'unansweredCount', v_res.unanswered_count,
    'timedOutCount', v_res.timed_out_count,
    'markedCount', v_res.marked_count,
    'maximumMarks', v_res.maximum_marks,
    'marksObtained', v_res.marks_obtained,
    'percentage', v_res.percentage,
    'qualifyingPercentage', v_res.qualifying_percentage,
    'performanceBand', v_res.performance_band,
    'qualificationStatus', v_res.qualification_status,
    'startedAt', v_res.started_at,
    'submittedAt', v_res.submitted_at,
    'evaluatedAt', v_res.evaluated_at,
    'durationSeconds', v_res.duration_seconds,
    'evaluationStatus', v_res.evaluation_status,
    'integrityStatus', v_res.integrity_status,
    'isPracticeOnly', v_res.is_practice_only,
    'topicResults', v_topics
  );
end;
$$;

-- 6. Idempotent Server-Side Evaluation RPC
create or replace function public.ft_evaluate_exam_v1(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, ft_exam_private
as $$
declare
  v_uid uuid := auth.uid();
  v_sess public.ft_exam_sessions%rowtype;
  v_cfg public.ft_exam_marking_configs%rowtype;
  v_existing jsonb;
  v_result_id uuid;
  v_total integer := 0;
  v_correct integer := 0;
  v_incorrect integer := 0;
  v_unanswered integer := 0;
  v_marked integer := 0;
  v_duration integer := 0;
  v_percentage numeric(5,2);
  v_marks numeric(6,2);
  v_band text;
  v_qual text;
  v_integrity text;
  v_invalid_data boolean := false;
  v_q record;
  v_selected text;
  v_correct_opt text;
  v_valid_opt boolean;
  v_class text;
  v_q_marks numeric(6,2);
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select * into v_sess
  from public.ft_exam_sessions
  where id = p_session_id
    and owner_id = v_uid
  for update;

  if not found then
    raise exception 'SESSION_NOT_FOUND';
  end if;

  -- Idempotency: return existing result if already evaluated
  v_existing := public.ft_get_exam_result_v1(p_session_id);
  if v_existing is not null then
    return v_existing;
  end if;

  if v_sess.status not in ('SUBMITTED', 'EXPIRED', 'EVALUATED') then
    raise exception 'SESSION_NOT_SUBMITTED';
  end if;

  select * into v_cfg
  from public.ft_exam_marking_configs
  where active = true
  order by created_at desc
  limit 1;

  if not found then
    raise exception 'MARKING_CONFIG_MISSING';
  end if;

  select count(*) into v_total
  from public.ft_exam_session_questions
  where session_id = p_session_id;

  if v_total <= 0 then
    raise exception 'NO_ASSIGNED_QUESTIONS';
  end if;

  v_duration := case
    when v_sess.started_at is not null and v_sess.submitted_at is not null
      then greatest(0, floor(extract(epoch from (v_sess.submitted_at - v_sess.started_at)))::integer)
    else 0
  end;

  v_integrity := case
    when v_sess.is_practice_only then 'PRACTICE_UNPROCTORED'
    else 'TIMING_LIMITED'
  end;

  insert into public.ft_exam_results (
    owner_id, business_id, assessment_id, exam_session_id,
    bank_version, marking_config_version, execution_mode,
    total_questions, correct_count, incorrect_count, unanswered_count,
    timed_out_count, marked_count,
    maximum_marks, marks_obtained, percentage, qualifying_percentage,
    performance_band, qualification_status,
    started_at, submitted_at, duration_seconds,
    evaluation_status, integrity_status, is_practice_only
  ) values (
    v_sess.owner_id, v_sess.business_id, v_sess.assessment_id, v_sess.id,
    v_sess.bank_version, v_cfg.marking_config_version, v_sess.execution_mode,
    v_total, 0, 0, v_total,
    0, 0,
    v_cfg.maximum_marks, 0, 0, v_cfg.qualifying_percentage,
    'NEEDS_IMPROVEMENT', 'PENDING_EVALUATION',
    v_sess.started_at, v_sess.submitted_at, v_duration,
    'PENDING_EVALUATION', v_integrity, v_sess.is_practice_only
  )
  returning id into v_result_id;

  for v_q in
    select
      sq.id as session_question_id,
      sq.question_id,
      sq.question_version,
      sq.option_order,
      q.topic_id,
      r.selected_option_id,
      coalesce(r.marked_for_review, false) as marked_for_review,
      ak.correct_option_id
    from public.ft_exam_session_questions sq
    join public.ft_exam_questions q on q.id = sq.question_id
    left join ft_exam_private.ft_exam_answer_keys ak on ak.question_id = sq.question_id
    left join public.ft_exam_responses r
      on r.session_id = sq.session_id and r.session_question_id = sq.id
    where sq.session_id = p_session_id
    order by sq.order_index asc
  loop
    if v_q.correct_option_id is null then
      v_invalid_data := true;
      exit;
    end if;

    if v_q.marked_for_review then
      v_marked := v_marked + 1;
    end if;

    v_selected := v_q.selected_option_id;
    v_correct_opt := v_q.correct_option_id;

    if v_selected is null or length(trim(v_selected)) = 0 then
      v_class := 'UNANSWERED';
      v_unanswered := v_unanswered + 1;
      v_q_marks := 0;
    else
      select exists (
        select 1
        from jsonb_array_elements(v_q.option_order) elem
        where elem->>'optionId' = v_selected
      ) into v_valid_opt;

      if not v_valid_opt then
        v_invalid_data := true;
        exit;
      end if;

      if v_selected = v_correct_opt then
        v_class := 'CORRECT';
        v_correct := v_correct + 1;
        v_q_marks := round((v_cfg.maximum_marks / v_total)::numeric, 2);
      else
        v_class := 'INCORRECT';
        v_incorrect := v_incorrect + 1;
        v_q_marks := 0;
      end if;
    end if;

    insert into ft_exam_private.ft_exam_question_evaluations (
      result_id, session_id, session_question_id, question_id, question_version,
      selected_option_id, correct_option_id, classification, marks_awarded, marked_for_review
    ) values (
      v_result_id, p_session_id, v_q.session_question_id, v_q.question_id, v_q.question_version,
      v_selected, v_correct_opt, v_class, v_q_marks, v_q.marked_for_review
    );
  end loop;

  if v_invalid_data then
    update public.ft_exam_results
    set
      evaluation_status = 'UNDER_REVIEW',
      qualification_status = 'UNDER_REVIEW',
      integrity_status = 'UNDER_REVIEW'
    where id = v_result_id;

    update public.ft_exam_sessions
    set status = 'UNDER_REVIEW', updated_at = now()
    where id = p_session_id;

    return public.ft_get_exam_result_v1(p_session_id);
  end if;

  v_percentage := round(((v_correct::numeric / v_total::numeric) * 100.0), 2);
  v_marks := round(((v_correct::numeric / v_total::numeric) * v_cfg.maximum_marks), 2);

  v_band := case
    when v_percentage >= 90 then 'EXCELLENT'
    when v_percentage >= 80 then 'VERY_GOOD'
    when v_percentage >= 70 then 'GOOD'
    when v_percentage >= 60 then 'SATISFACTORY'
    else 'NEEDS_IMPROVEMENT'
  end;

  v_qual := case
    when v_percentage >= v_cfg.qualifying_percentage then 'QUALIFIED'
    else 'NEEDS_IMPROVEMENT'
  end;

  update public.ft_exam_results
  set
    correct_count = v_correct,
    incorrect_count = v_incorrect,
    unanswered_count = v_unanswered,
    marked_count = v_marked,
    marks_obtained = v_marks,
    percentage = v_percentage,
    performance_band = v_band,
    qualification_status = v_qual,
    evaluation_status = 'EVALUATED',
    evaluated_at = now()
  where id = v_result_id;

  insert into public.ft_exam_topic_results (
    result_id, owner_id, exam_session_id, topic_id,
    total_questions, attempted_count, correct_count, incorrect_count, unanswered_count, topic_percentage
  )
  select
    v_result_id,
    v_sess.owner_id,
    p_session_id,
    q.topic_id,
    count(*)::integer as total_questions,
    count(*) filter (where qe.classification <> 'UNANSWERED')::integer as attempted_count,
    count(*) filter (where qe.classification = 'CORRECT')::integer as correct_count,
    count(*) filter (where qe.classification = 'INCORRECT')::integer as incorrect_count,
    count(*) filter (where qe.classification = 'UNANSWERED')::integer as unanswered_count,
    round(((count(*) filter (where qe.classification = 'CORRECT'))::numeric / count(*)::numeric) * 100.0, 2)
  from ft_exam_private.ft_exam_question_evaluations qe
  join public.ft_exam_questions q on q.id = qe.question_id
  where qe.result_id = v_result_id
  group by q.topic_id;

  update public.ft_exam_sessions
  set status = 'EVALUATED', updated_at = now()
  where id = p_session_id;

  return public.ft_get_exam_result_v1(p_session_id);
end;
$$;

revoke all on function public.ft_get_exam_result_v1(uuid) from public;
grant execute on function public.ft_get_exam_result_v1(uuid) to authenticated;

revoke all on function public.ft_evaluate_exam_v1(uuid) from public;
grant execute on function public.ft_evaluate_exam_v1(uuid) to authenticated;

commit;
