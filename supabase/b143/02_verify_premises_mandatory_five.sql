-- FoodTrust B14.3 Verification Script

select
  'ft_mandatory_evidence_ids_v1_exists' as check_name,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'ft_mandatory_evidence_ids_v1'
  ) as passed;

select
  'ft_calculate_rating_v1_uses_b143' as check_name,
  pg_get_functiondef(p.oid) ilike '%2026.12-b143%' as passed
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'ft_calculate_rating_v1';
