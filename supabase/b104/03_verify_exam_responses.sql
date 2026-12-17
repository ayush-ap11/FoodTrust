-- B10.4 Verification Script (Read-Only)
-- Run in Supabase SQL Editor after 01_exam_responses.sql and 02_exam_response_operations.sql.

-- 1. Verify ft_exam_responses has RLS enabled
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  case when c.relrowsecurity then 'PASS' else 'FAIL' end as status
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r'
  and n.nspname = 'public'
  and c.relname = 'ft_exam_responses';

-- 2. Verify authenticated has ZERO INSERT/UPDATE/DELETE privileges on ft_exam_responses
select
  grantee,
  table_name,
  privilege_type,
  'FAIL' as status
from information_schema.table_privileges
where grantee in ('anon', 'authenticated', 'PUBLIC')
  and table_schema = 'public'
  and table_name = 'ft_exam_responses'
  and privilege_type in ('INSERT', 'UPDATE', 'DELETE');

-- 3. Verify all 3 B10.4 RPCs exist
select
  p.proname as function_name,
  'PASS' as status
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'ft_save_exam_response_v1',
    'ft_get_exam_progress_v1',
    'ft_submit_exam_session_v1'
  )
order by p.proname;
