-- B09.2 Consolidated Final Verification (B03 through B09)
-- Expect 20 PASS rows (11 tables + 4 buckets + storage.objects + 4 RPCs).
with
expected_tables(name, kind) as (values
  ('ft_profiles', 'owner'),
  ('ft_businesses', 'owner'),
  ('ft_hours', 'owner'),
  ('ft_categories', 'owner'),
  ('ft_foods', 'owner'),
  ('ft_registrations', 'owner'),
  ('ft_assessments', 'owner'),
  ('ft_answers', 'owner'),
  ('ft_documents', 'b05_meta'),
  ('ft_evidence', 'b05_meta'),
  ('ft_reviews', 'locked')
),
expected_buckets(id, mimes) as (values
  ('registration-documents', array['image/jpeg','image/png','application/pdf']),
  ('training-certificates', array['image/jpeg','image/png','application/pdf']),
  ('premises-evidence', array['image/jpeg']),
  ('digital-certificates', array['application/pdf'])
),
expected_rpcs(name) as (values
  ('ft_sync_business_selections_v1'),
  ('ft_retire_document_v1'),
  ('ft_retire_evidence_v1'),
  ('ft_sync_questionnaire_v1')
)
select
  'table' as layer,
  e.name as item,
  case
    when c.oid is null or not c.relrowsecurity then 'FAIL'
    when has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then 'FAIL'
    when e.kind = 'locked' then
      case when has_any_column_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE') or exists(select 1 from pg_policy p where p.polrelid = c.oid) then 'FAIL' else 'PASS' end
    when e.kind = 'owner' then
      case when has_table_privilege('authenticated', c.oid, 'SELECT')
        and has_table_privilege('authenticated', c.oid, 'INSERT')
        and has_any_column_privilege('authenticated', c.oid, 'UPDATE')
        and not has_column_privilege('authenticated', c.oid, 'owner_id', 'UPDATE')
        and (select count(*) from pg_policy p where p.polrelid = c.oid and p.polname in ('ft_self_read','ft_self_create','ft_self_edit')) = 3
      then 'PASS' else 'FAIL' end
    when e.kind = 'b05_meta' then
      case when has_table_privilege('authenticated', c.oid, 'SELECT')
        and has_table_privilege('authenticated', c.oid, 'INSERT')
        and not has_table_privilege('authenticated', c.oid, 'DELETE')
        and (select count(*) from pg_policy p where p.polrelid = c.oid and p.polname in ('ft05_read','ft05_insert')) = 2
      then 'PASS' else 'FAIL' end
  end as status
from expected_tables e
left join pg_class c on c.relname = e.name and c.relnamespace = 'public'::regnamespace and c.relkind = 'r'

union all

select
  'bucket' as layer,
  w.id as item,
  case
    when b.id is not null
      and b.public is false
      and b.file_size_limit between 10000000 and 10485760
      and b.allowed_mime_types @> w.mimes and w.mimes @> b.allowed_mime_types
    then 'PASS' else 'FAIL'
  end as status
from expected_buckets w
left join storage.buckets b on b.id = w.id

union all

select
  'storage' as layer,
  'storage.objects' as item,
  case
    when (select relrowsecurity from pg_class where oid = 'storage.objects'::regclass)
      and (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname in ('ft05_read','ft05_insert')) = 2
    then 'PASS' else 'FAIL'
  end as status

union all

select
  'rpc' as layer,
  r.name as item,
  case
    when p.oid is not null
      and p.prosecdef
      and not has_function_privilege('anon', p.oid, 'EXECUTE')
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
    then 'PASS' else 'FAIL'
  end as status
from expected_rpcs r
left join pg_proc p on p.proname = r.name and p.pronamespace = 'public'::regnamespace
order by layer, item;
