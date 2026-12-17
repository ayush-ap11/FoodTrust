-- B10.1–B10.4 Master Examination Architecture Verification (Read-Only)
-- Distinguishes configuration readiness from production content approval.

-- 1. Question Bank & Translation Totals
select
  'b101_active_questions' as check_name,
  count(*) as observed,
  case when count(*) = 200 then 'PASS' else 'FAIL' end as status
from public.ft_exam_questions where active = true;

select
  'b101_translations' as check_name,
  count(*) as observed,
  case when count(*) = 600 then 'PASS' else 'FAIL' end as status
from public.ft_exam_question_translations;

select
  'b101_private_answer_keys' as check_name,
  count(*) as observed,
  case when count(*) = 200 then 'PASS' else 'FAIL' end as status
from ft_exam_private.ft_exam_answer_keys;

-- 2. Production Approval Status vs Dev Simulation Readiness
select
  review_status,
  human_language_review_pending,
  count(*) as question_count
from public.ft_exam_questions
where active = true
group by review_status, human_language_review_pending
order by review_status;

select
  config_version,
  allow_dev_simulation,
  questions_per_exam,
  duration_minutes,
  case when allow_dev_simulation = false then 'PRODUCTION_LOCKED' else 'DEV_SIMULATION_ENABLED' end as mode_status
from public.ft_exam_configs
where active = true;

-- 3. RLS Check across all B10.1, B10.2, B10.4 tables
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  case when c.relrowsecurity then 'PASS' else 'FAIL' end as status
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r'
  and (
    (n.nspname = 'public' and c.relname like 'ft_exam_%')
    or (n.nspname = 'ft_exam_private' and c.relname like 'ft_exam_%')
  )
order by n.nspname, c.relname;

-- 4. Private Answer Key Exposure Check (must return 0 rows)
select
  grantee,
  table_schema,
  table_name,
  privilege_type,
  'FAIL' as status
from information_schema.table_privileges
where grantee in ('anon', 'authenticated', 'PUBLIC')
  and table_schema = 'ft_exam_private';

-- 5. All Required B10.2 + B10.4 RPCs
select
  p.proname as rpc_name,
  'PASS' as status
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'ft_check_exam_eligibility_v1',
    'ft_prepare_exam_session_v1',
    'ft_start_exam_session_v1',
    'ft_get_exam_session_v1',
    'ft_save_exam_response_v1',
    'ft_get_exam_progress_v1',
    'ft_submit_exam_session_v1'
  )
order by p.proname;
