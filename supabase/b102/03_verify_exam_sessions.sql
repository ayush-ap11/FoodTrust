-- B10.2 Verification Script (Read-Only)
-- Run in Supabase SQL Editor after 01_exam_sessions.sql and 02_exam_selection_engine.sql.

-- 1. Verify B10.2 tables exist with RLS enabled
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  case when c.relrowsecurity then 'PASS' else 'FAIL' end as status
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r'
  and (
    (n.nspname = 'public' and c.relname in ('ft_exam_sessions', 'ft_exam_session_questions'))
    or (n.nspname = 'ft_exam_private' and c.relname = 'ft_exam_session_diagnostics')
  )
order by n.nspname, c.relname;

-- 2. Verify partial unique index preventing duplicate active sessions exists
select
  indexname,
  case when indexname = 'ft_exam_sessions_one_active_idx' then 'PASS' else 'FAIL' end as status
from pg_indexes
where schemaname = 'public'
  and tablename = 'ft_exam_sessions'
  and indexname = 'ft_exam_sessions_one_active_idx';

-- 3. Verify allow_dev_simulation defaults to false
select
  config_version,
  allow_dev_simulation,
  case when allow_dev_simulation = false then 'PASS' else 'WARNING' end as status
from public.ft_exam_configs
where active = true;

-- 4. Verify all 4 B10.2 RPCs exist
select
  p.proname as function_name,
  'PASS' as status
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'ft_check_exam_eligibility_v1',
    'ft_prepare_exam_session_v1',
    'ft_start_exam_session_v1',
    'ft_get_exam_session_v1'
  )
order by p.proname;

-- 5. Verify authenticated has ZERO INSERT/UPDATE/DELETE privileges on session tables
select
  grantee,
  table_schema,
  table_name,
  privilege_type,
  'FAIL' as status
from information_schema.table_privileges
where grantee in ('anon', 'authenticated', 'PUBLIC')
  and table_schema in ('public', 'ft_exam_private')
  and table_name in ('ft_exam_sessions', 'ft_exam_session_questions', 'ft_exam_session_diagnostics')
  and privilege_type in ('INSERT', 'UPDATE', 'DELETE');
