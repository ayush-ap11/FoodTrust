-- B10.5 Verification Script: 02_verify_exam_evaluation.sql
-- Checks tables, RLS, private evaluation isolation, and marking config.

with checks as (
  select
    1 as sort_order,
    'active_marking_config_1_0_0'::text as check_name,
    '1'::text as expected_value,
    (select count(*)::text from public.ft_exam_marking_configs where marking_config_version = '1.0.0' and active = true) as actual_value,
    (select count(*) = 1 from public.ft_exam_marking_configs where marking_config_version = '1.0.0' and active = true) as passed

  union all
  select
    2,
    'rls_enabled_on_b105_tables',
    '4',
    (
      select count(*)::text
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where (
        (n.nspname = 'public' and c.relname in ('ft_exam_marking_configs', 'ft_exam_results', 'ft_exam_topic_results'))
        or (n.nspname = 'ft_exam_private' and c.relname = 'ft_exam_question_evaluations')
      )
      and c.relrowsecurity = true
    ),
    (
      select count(*) = 4
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where (
        (n.nspname = 'public' and c.relname in ('ft_exam_marking_configs', 'ft_exam_results', 'ft_exam_topic_results'))
        or (n.nspname = 'ft_exam_private' and c.relname = 'ft_exam_question_evaluations')
      )
      and c.relrowsecurity = true
    )

  union all
  select
    3,
    'private_question_evaluations_zero_client_privs',
    '0',
    (
      select count(*)::text
      from information_schema.table_privileges
      where table_schema = 'ft_exam_private'
        and table_name = 'ft_exam_question_evaluations'
        and grantee in ('anon', 'authenticated')
    ),
    (
      select count(*) = 0
      from information_schema.table_privileges
      where table_schema = 'ft_exam_private'
        and table_name = 'ft_exam_question_evaluations'
        and grantee in ('anon', 'authenticated')
    )

  union all
  select
    4,
    'no_client_write_privs_on_results',
    '0',
    (
      select count(*)::text
      from information_schema.table_privileges
      where table_schema = 'public'
        and table_name in ('ft_exam_results', 'ft_exam_topic_results')
        and grantee in ('anon', 'authenticated')
        and privilege_type in ('INSERT', 'UPDATE', 'DELETE')
    ),
    (
      select count(*) = 0
      from information_schema.table_privileges
      where table_schema = 'public'
        and table_name in ('ft_exam_results', 'ft_exam_topic_results')
        and grantee in ('anon', 'authenticated')
        and privilege_type in ('INSERT', 'UPDATE', 'DELETE')
    )
)
select
  check_name,
  expected_value,
  actual_value,
  case when passed then 'PASS' else 'FAIL' end as status
from checks
order by sort_order;
