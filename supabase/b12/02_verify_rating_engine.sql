-- B12 Verification Script
with checks as (
  select
    'active_rating_config_v1' as check_name,
    (
      select count(*) from public.ft_rating_configs
      where rating_version = 'FOODTRUST_RATING_V1' and active = true
    ) as actual_value,
    1::bigint as expected_value
  union all
  select
    'rls_enabled_on_b12_tables' as check_name,
    (
      select count(*)
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname in ('ft_rating_configs', 'ft_rating_snapshots')
        and c.relrowsecurity = true
    ) as actual_value,
    2::bigint as expected_value
  union all
  select
    'no_client_write_privs_on_rating_snapshots' as check_name,
    (
      select count(*)
      from information_schema.table_privileges
      where table_schema = 'public'
        and table_name = 'ft_rating_snapshots'
        and grantee in ('anon', 'authenticated')
        and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
    ) as actual_value,
    0::bigint as expected_value
  union all
  select
    'b12_star_boundary_parity' as check_name,
    (
      select count(*)
      where public.ft_compute_star_rating_v1(0) = 0
        and public.ft_compute_star_rating_v1(49.99) = 0
        and public.ft_compute_star_rating_v1(50.00) = 1
        and public.ft_compute_star_rating_v1(59.99) = 1
        and public.ft_compute_star_rating_v1(60.00) = 2
        and public.ft_compute_star_rating_v1(69.99) = 2
        and public.ft_compute_star_rating_v1(70.00) = 3
        and public.ft_compute_star_rating_v1(79.99) = 3
        and public.ft_compute_star_rating_v1(80.00) = 4
        and public.ft_compute_star_rating_v1(89.99) = 4
        and public.ft_compute_star_rating_v1(90.00) = 5
        and public.ft_compute_star_rating_v1(100.00) = 5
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
