-- B10.2: Server-Side Examination Selection Engine & Session Lifecycle RPCs
-- Run in Supabase SQL Editor AFTER 01_exam_sessions.sql.

begin;
set local search_path = pg_catalog, public, ft_exam_private;
set local lock_timeout = '5s';

-- Helper: Validate language code
create or replace function ft_exam_private.ft_normalize_exam_language(p_lang text)
returns text
language sql
immutable
as $$
  select case when p_lang in ('en', 'hi', 'mr') then p_lang else 'en' end;
$$;

-- Helper: Resolve effective execution mode on the trusted backend
create or replace function ft_exam_private.ft_resolve_execution_mode(
  p_config_version text,
  p_dev_mode boolean
)
returns text
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_allow_dev boolean := false;
begin
  if coalesce(p_dev_mode, false) = false then
    return 'PRODUCTION';
  end if;

  select allow_dev_simulation into v_allow_dev
  from public.ft_exam_configs
  where config_version = p_config_version and active = true;

  if coalesce(v_allow_dev, false) then
    return 'DEVELOPMENT';
  end if;

  raise exception 'DEV_MODE_DISABLED';
end;
$$;

-- 1. Check Examination Eligibility
create or replace function public.ft_check_exam_eligibility_v1(
  p_business_id uuid,
  p_language text default 'en',
  p_dev_mode boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, ft_exam_private
as $$
declare
  v_owner uuid := auth.uid();
  v_cfg public.ft_exam_configs%rowtype;
  v_mode text;
  v_dietary text;
  v_cats text[];
  v_foods text[];
  v_eligible_count integer := 0;
  v_active_session_id uuid;
begin
  if v_owner is null then
    return jsonb_build_object(
      'eligible', false,
      'reason_code', 'UNAUTHORIZED',
      'execution_mode', 'PRODUCTION',
      'total_eligible_questions', 0,
      'active_session_id', null
    );
  end if;

  select * into v_cfg
  from public.ft_exam_configs
  where active = true
  order by created_at desc
  limit 1;

  begin
    v_mode := ft_exam_private.ft_resolve_execution_mode(v_cfg.config_version, p_dev_mode);
  exception when others then
    return jsonb_build_object(
      'eligible', false,
      'reason_code', 'DEV_MODE_DISABLED',
      'execution_mode', 'PRODUCTION',
      'total_eligible_questions', 0,
      'active_session_id', null
    );
  end;

  select b.dietary_id into v_dietary
  from public.ft_businesses b
  where b.id = p_business_id and b.owner_id = v_owner;

  if not found then
    return jsonb_build_object(
      'eligible', false,
      'reason_code', 'BUSINESS_NOT_FOUND',
      'execution_mode', v_mode,
      'total_eligible_questions', 0,
      'active_session_id', null
    );
  end if;

  select coalesce(array_agg(c.category_id), '{}') into v_cats
  from public.ft_categories c
  where c.owner_id = v_owner and c.business_id = p_business_id;

  select coalesce(array_agg(f.food_id), '{}') into v_foods
  from public.ft_foods f
  where f.owner_id = v_owner and f.business_id = p_business_id;

  -- Expire any timed-out IN_PROGRESS session first
  update public.ft_exam_sessions s
  set status = 'EXPIRED', updated_at = now()
  where s.owner_id = v_owner
    and s.business_id = p_business_id
    and s.status = 'IN_PROGRESS'
    and s.expires_at is not null
    and s.expires_at <= now();

  select s.id into v_active_session_id
  from public.ft_exam_sessions s
  where s.owner_id = v_owner
    and s.business_id = p_business_id
    and s.status in ('CREATED', 'READY', 'IN_PROGRESS')
  order by s.created_at desc
  limit 1;

  select count(distinct q.question_code) into v_eligible_count
  from public.ft_exam_questions q
  where q.active = true
    and (
      (v_mode = 'PRODUCTION' and q.review_status = 'APPROVED' and q.human_language_review_pending = false)
      or (v_mode = 'DEVELOPMENT' and q.review_status not in ('RETIRED', 'DRAFT'))
    )
    and (select count(*) from public.ft_exam_question_translations qt where qt.question_id = q.id) = 3
    and (
      q.applicability_scope = 'GENERAL'
      or exists (select 1 from public.ft_exam_question_businesses qb where qb.question_id = q.id and qb.business_category_id = any(v_cats))
      or exists (select 1 from public.ft_exam_question_foods qf where qf.question_id = q.id and qf.food_type_id = any(v_foods))
    );

  return jsonb_build_object(
    'eligible', v_eligible_count >= v_cfg.questions_per_exam,
    'reason_code', case when v_eligible_count >= v_cfg.questions_per_exam then 'ELIGIBLE' else 'INSUFFICIENT_ELIGIBLE_QUESTIONS' end,
    'execution_mode', v_mode,
    'total_eligible_questions', v_eligible_count,
    'active_session_id', v_active_session_id
  );
end;
$$;

-- 2. Prepare Examination Session (creates or reuses active session WITHOUT releasing questions)
create or replace function public.ft_prepare_exam_session_v1(
  p_business_id uuid,
  p_assessment_id uuid default null,
  p_language text default 'en',
  p_dev_mode boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, ft_exam_private
as $$
declare
  v_owner uuid := auth.uid();
  v_lang text := ft_exam_private.ft_normalize_exam_language(p_language);
  v_cfg public.ft_exam_configs%rowtype;
  v_mode text;
  v_session public.ft_exam_sessions%rowtype;
  v_cats text[];
  v_foods text[];
  v_recent_qids uuid[];
  v_picked_count integer := 0;
  v_q record;
  v_opt_order jsonb;
  v_idx integer := 0;
begin
  if v_owner is null then
    raise exception 'UNAUTHORIZED';
  end if;

  -- Serialize concurrent prepare calls for same owner + business
  perform pg_advisory_xact_lock(hashtext(v_owner::text || ':' || p_business_id::text));

  if not exists (
    select 1 from public.ft_businesses b where b.id = p_business_id and b.owner_id = v_owner
  ) then
    raise exception 'BUSINESS_NOT_FOUND';
  end if;

  select * into v_cfg
  from public.ft_exam_configs
  where active = true
  order by created_at desc
  limit 1;

  v_mode := ft_exam_private.ft_resolve_execution_mode(v_cfg.config_version, p_dev_mode);

  -- Expire timed-out active session
  update public.ft_exam_sessions s
  set status = 'EXPIRED', updated_at = now()
  where s.owner_id = v_owner
    and s.business_id = p_business_id
    and s.status = 'IN_PROGRESS'
    and s.expires_at is not null
    and s.expires_at <= now();

  -- Reuse existing active session if one already exists
  select * into v_session
  from public.ft_exam_sessions s
  where s.owner_id = v_owner
    and s.business_id = p_business_id
    and coalesce(s.assessment_id, '00000000-0000-0000-0000-000000000000'::uuid)
      = coalesce(p_assessment_id, '00000000-0000-0000-0000-000000000000'::uuid)
    and s.status in ('CREATED', 'READY', 'IN_PROGRESS')
  limit 1;

  if found then
    return public.ft_get_exam_session_v1(v_session.id, v_lang);
  end if;

  select coalesce(array_agg(c.category_id), '{}') into v_cats
  from public.ft_categories c
  where c.owner_id = v_owner and c.business_id = p_business_id;

  select coalesce(array_agg(f.food_id), '{}') into v_foods
  from public.ft_foods f
  where f.owner_id = v_owner and f.business_id = p_business_id;

  select coalesce(array_agg(sq.question_id), '{}') into v_recent_qids
  from public.ft_exam_session_questions sq
  join public.ft_exam_sessions s on s.id = sq.session_id
  where s.owner_id = v_owner
    and s.business_id = p_business_id
    and s.status in ('SUBMITTED', 'EVALUATED', 'EXPIRED');

  insert into public.ft_exam_sessions (
    owner_id, business_id, assessment_id, bank_version, configuration_version,
    language, status, execution_mode, is_practice_only,
    total_questions, duration_seconds
  ) values (
    v_owner, p_business_id, p_assessment_id, v_cfg.bank_version, v_cfg.config_version,
    v_lang, 'READY', v_mode, (v_mode = 'DEVELOPMENT'),
    v_cfg.questions_per_exam, v_cfg.duration_minutes * 60
  )
  returning * into v_session;

  -- Select 25 unique eligible questions (preferring contextual & unseen questions, randomized server-side)
  for v_q in
    select q.id, q.question_version
    from public.ft_exam_questions q
    where q.active = true
      and (
        (v_mode = 'PRODUCTION' and q.review_status = 'APPROVED' and q.human_language_review_pending = false)
        or (v_mode = 'DEVELOPMENT' and q.review_status not in ('RETIRED', 'DRAFT'))
      )
      and (select count(*) from public.ft_exam_question_translations qt where qt.question_id = q.id) = 3
      and (
        q.applicability_scope = 'GENERAL'
        or exists (select 1 from public.ft_exam_question_businesses qb where qb.question_id = q.id and qb.business_category_id = any(v_cats))
        or exists (select 1 from public.ft_exam_question_foods qf where qf.question_id = q.id and qf.food_type_id = any(v_foods))
      )
    order by
      (case when q.id = any(v_recent_qids) then 1 else 0 end),
      (case when q.applicability_scope <> 'GENERAL' then 0 else 1 end),
      random()
    limit v_cfg.questions_per_exam
  loop
    v_idx := v_idx + 1;
    select jsonb_agg(
      jsonb_build_object(
        'sessionOptionId', gen_random_uuid(),
        'optionId', o.id,
        'displayOrder', row_num
      )
      order by row_num
    ) into v_opt_order
    from (
      select o.id, row_number() over (order by random()) as row_num
      from public.ft_exam_options o
      where o.question_id = v_q.id
    ) o;

    insert into public.ft_exam_session_questions (
      session_id, owner_id, order_index, question_id, question_version, option_order
    ) values (
      v_session.id, v_owner, v_idx, v_q.id, v_q.question_version, v_opt_order
    );
    v_picked_count := v_picked_count + 1;
  end loop;

  if v_picked_count < v_cfg.questions_per_exam then
    raise exception 'INSUFFICIENT_ELIGIBLE_QUESTIONS';
  end if;

  insert into ft_exam_private.ft_exam_session_diagnostics (
    session_id, owner_id, business_context, selection_diagnostics
  ) values (
    v_session.id,
    v_owner,
    jsonb_build_object('categories', v_cats, 'foods', v_foods),
    jsonb_build_object('selectedCount', v_picked_count, 'executionMode', v_mode)
  );

  return public.ft_get_exam_session_v1(v_session.id, v_lang);
end;
$$;

-- 3. Start Examination Session (starts server-side timer & returns sanitized questions)
create or replace function public.ft_start_exam_session_v1(
  p_session_id uuid,
  p_language text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, ft_exam_private
as $$
declare
  v_owner uuid := auth.uid();
  v_session public.ft_exam_sessions%rowtype;
  v_lang text;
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

  v_lang := case
    when p_language in ('en', 'hi', 'mr') then p_language
    else v_session.language
  end;

  if v_session.status in ('CREATED', 'READY') then
    update public.ft_exam_sessions
    set
      status = 'IN_PROGRESS',
      language = v_lang,
      started_at = now(),
      expires_at = now() + make_interval(secs => duration_seconds),
      updated_at = now()
    where id = p_session_id and owner_id = v_owner;
  elsif v_session.status = 'IN_PROGRESS' and v_session.expires_at <= now() then
    update public.ft_exam_sessions
    set status = 'EXPIRED', updated_at = now()
    where id = p_session_id and owner_id = v_owner;
  elsif v_session.status = 'IN_PROGRESS' and p_language in ('en', 'hi', 'mr') then
    update public.ft_exam_sessions
    set language = v_lang, updated_at = now()
    where id = p_session_id and owner_id = v_owner;
  end if;

  return public.ft_get_exam_session_v1(p_session_id, v_lang);
end;
$$;

-- 4. Retrieve Examination Session (sanitized; questions released ONLY when IN_PROGRESS)
create or replace function public.ft_get_exam_session_v1(
  p_session_id uuid,
  p_language text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, ft_exam_private
as $$
declare
  v_owner uuid := auth.uid();
  v_session public.ft_exam_sessions%rowtype;
  v_lang text;
  v_questions jsonb := '[]'::jsonb;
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

  if v_session.status = 'IN_PROGRESS' and v_session.expires_at is not null and v_session.expires_at <= now() then
    update public.ft_exam_sessions
    set status = 'EXPIRED', updated_at = now()
    where id = p_session_id and owner_id = v_owner
    returning * into v_session;
  end if;

  v_lang := case
    when p_language in ('en', 'hi', 'mr') then p_language
    else v_session.language
  end;

  if p_language in ('en', 'hi', 'mr') and p_language <> v_session.language and v_session.status in ('CREATED', 'READY', 'IN_PROGRESS') then
    update public.ft_exam_sessions
    set language = v_lang, updated_at = now()
    where id = p_session_id and owner_id = v_owner
    returning * into v_session;
  end if;

  if v_session.status = 'IN_PROGRESS' then
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'session_question_id', sq.id,
          'order_index', sq.order_index,
          'question_code', q.question_code,
          'topic_id', q.topic_id,
          'difficulty', q.difficulty,
          'question_style', q.question_style,
          'critical_safety_topic', q.critical_safety_topic,
          'prompt', qt.prompt,
          'options', (
            select jsonb_agg(
              jsonb_build_object(
                'session_option_id', opt_elem->>'sessionOptionId',
                'option_id', opt_elem->>'optionId',
                'display_order', (opt_elem->>'displayOrder')::integer,
                'text', ot.option_text
              )
              order by (opt_elem->>'displayOrder')::integer
            )
            from jsonb_array_elements(sq.option_order) as opt_elem
            join public.ft_exam_option_translations ot
              on ot.option_id = (opt_elem->>'optionId')
             and ot.language_code = v_lang
          )
        )
        order by sq.order_index
      ),
      '[]'::jsonb
    ) into v_questions
    from public.ft_exam_session_questions sq
    join public.ft_exam_questions q on q.id = sq.question_id
    join public.ft_exam_question_translations qt
      on qt.question_id = q.id and qt.language_code = v_lang
    where sq.session_id = v_session.id
      and sq.owner_id = v_owner;
  end if;

  return jsonb_build_object(
    'session', jsonb_build_object(
      'id', v_session.id,
      'owner_id', v_session.owner_id,
      'business_id', v_session.business_id,
      'assessment_id', v_session.assessment_id,
      'bank_version', v_session.bank_version,
      'configuration_version', v_session.configuration_version,
      'language', v_session.language,
      'status', v_session.status,
      'execution_mode', v_session.execution_mode,
      'is_practice_only', v_session.is_practice_only,
      'total_questions', v_session.total_questions,
      'duration_seconds', v_session.duration_seconds,
      'readiness', v_session.readiness_metadata,
      'created_at', v_session.created_at,
      'started_at', v_session.started_at,
      'expires_at', v_session.expires_at,
      'submitted_at', v_session.submitted_at,
      'updated_at', v_session.updated_at
    ),
    'questions', v_questions
  );
end;
$$;

revoke all on function
  public.ft_check_exam_eligibility_v1(uuid, text, boolean),
  public.ft_prepare_exam_session_v1(uuid, uuid, text, boolean),
  public.ft_start_exam_session_v1(uuid, text),
  public.ft_get_exam_session_v1(uuid, text)
from public, anon;

grant execute on function
  public.ft_check_exam_eligibility_v1(uuid, text, boolean),
  public.ft_prepare_exam_session_v1(uuid, uuid, text, boolean),
  public.ft_start_exam_session_v1(uuid, text),
  public.ft_get_exam_session_v1(uuid, text)
to authenticated;

commit;
