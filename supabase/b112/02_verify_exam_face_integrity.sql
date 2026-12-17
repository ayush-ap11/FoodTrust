-- B11.2 Verification Script
with checks as (
  select
    'b112_event_type_constraint_present' as check_name,
    (
      select count(*)
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
      where n.nspname = 'public'
        and t.relname = 'ft_exam_integrity_events'
        and c.conname = 'ft_exam_integrity_events_event_type_check'
        and pg_get_constraintdef(c.oid) like '%MULTIPLE_FACES_DETECTED%'
    ) as actual_value,
    1::bigint as expected_value
)
select
  check_name,
  actual_value,
  expected_value,
  case when actual_value = expected_value then 'PASS' else 'FAIL' end as status
from checks;
