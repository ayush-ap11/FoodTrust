-- B11.1 Verification Script
with checks as (
  select
    'rls_enabled_on_b111_table' as check_name,
    (
      select count(*)
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = 'ft_exam_integrity_events'
        and c.relrowsecurity = true
    ) as actual_value,
    1::bigint as expected_value
  union all
  select
    'no_client_write_privs_on_integrity_events' as check_name,
    (
      select count(*)
      from information_schema.table_privileges
      where table_schema = 'public'
        and table_name = 'ft_exam_integrity_events'
        and grantee in ('anon', 'authenticated')
        and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
    ) as actual_value,
    0::bigint as expected_value
  union all
  select
    'b111_rpc_exists' as check_name,
    (
      select count(*)
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname = 'ft_record_exam_integrity_events_v1'
    ) as actual_value,
    1::bigint as expected_value
)
select
  check_name,
  actual_value,
  expected_value,
  case when actual_value = expected_value then 'PASS' else 'FAIL' end as status
from checks
order by check_name;
