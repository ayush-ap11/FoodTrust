-- B13 Verification Script
with checks as (
  select
    'rls_enabled_on_ft_certificates' as check_name,
    (
      select count(*)
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = 'ft_certificates'
        and c.relrowsecurity = true
    ) as actual_value,
    1::bigint as expected_value
  union all
  select
    'no_client_write_privs_on_ft_certificates' as check_name,
    (
      select count(*)
      from information_schema.table_privileges
      where table_schema = 'public'
        and table_name = 'ft_certificates'
        and grantee in ('anon', 'authenticated')
        and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
    ) as actual_value,
    0::bigint as expected_value
  union all
  select
    'b13_rpcs_present' as check_name,
    (
      select count(*)
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname in (
          'ft_issue_certificate_v1',
          'ft_get_latest_certificate_v1',
          'ft_record_certificate_pdf_digest_v1'
        )
    ) as actual_value,
    3::bigint as expected_value
)
select
  check_name,
  actual_value,
  expected_value,
  case when actual_value = expected_value then 'PASS' else 'FAIL' end as status
from checks
order by check_name;
