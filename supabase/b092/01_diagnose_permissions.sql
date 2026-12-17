-- B09.2 Read-Only Diagnostic Script (B03 through B09)
-- Safe to run repeatedly in Supabase SQL Editor. Makes zero modifications.
with
table_checks(item_name, category) as (values
  ('ft_profiles', 'owner_table'),
  ('ft_businesses', 'owner_table'),
  ('ft_hours', 'owner_table'),
  ('ft_categories', 'owner_table'),
  ('ft_foods', 'owner_table'),
  ('ft_registrations', 'owner_table'),
  ('ft_assessments', 'owner_table'),
  ('ft_answers', 'owner_table'),
  ('ft_documents', 'b05_metadata_table'),
  ('ft_evidence', 'b05_metadata_table'),
  ('ft_reviews', 'server_only_table')
),
bucket_checks(id, mimes) as (values
  ('registration-documents', array['image/jpeg','image/png','application/pdf']),
  ('training-certificates', array['image/jpeg','image/png','application/pdf']),
  ('premises-evidence', array['image/jpeg']),
  ('digital-certificates', array['application/pdf'])
),
rpc_checks(fn_name) as (values
  ('ft_sync_business_selections_v1'),
  ('ft_retire_document_v1'),
  ('ft_retire_evidence_v1'),
  ('ft_sync_questionnaire_v1')
)
select
  'table' as scope,
  t.item_name as object_name,
  case
    when c.oid is null then 'FAIL'
    when not c.relrowsecurity then 'FAIL'
    when has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then 'FAIL'
    when t.category = 'server_only_table' then
      case
        when has_any_column_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE')
          or exists(select 1 from pg_policy p where p.polrelid = c.oid) then 'FAIL'
        else 'PASS'
      end
    when t.category = 'owner_table' then
      case
        when not has_table_privilege('authenticated', c.oid, 'SELECT')
          or not has_table_privilege('authenticated', c.oid, 'INSERT')
          or not has_any_column_privilege('authenticated', c.oid, 'UPDATE')
          or (select count(*) from pg_policy p where p.polrelid = c.oid and p.polname in ('ft_self_read','ft_self_create','ft_self_edit')) <> 3
        then 'FAIL'
        else 'PASS'
      end
    when t.category = 'b05_metadata_table' then
      case
        when not has_table_privilege('authenticated', c.oid, 'SELECT')
          or not has_table_privilege('authenticated', c.oid, 'INSERT') then 'FAIL'
        when (select count(*) from pg_policy p where p.polrelid = c.oid and p.polname in ('ft05_read','ft05_insert')) <> 2 then 'FAIL'
        when t.item_name = 'ft_documents' and not exists(select 1 from information_schema.columns where table_schema='public' and table_name='ft_documents' and column_name='local_id') then 'WARNING'
        when t.item_name = 'ft_evidence' and not exists(select 1 from information_schema.columns where table_schema='public' and table_name='ft_evidence' and column_name='requirement_status') then 'WARNING'
        else 'PASS'
      end
  end as status,
  case
    when c.oid is null then 'Table missing: run B03 01_schema.sql'
    when not c.relrowsecurity then 'Enable RLS on table'
    when has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then 'Revoke all privileges from anon'
    when t.category = 'server_only_table' and (has_any_column_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE') or exists(select 1 from pg_policy p where p.polrelid = c.oid))
      then 'Revoke client grants/policies from ft_reviews'
    when t.category = 'owner_table' and (not has_table_privilege('authenticated', c.oid, 'SELECT') or (select count(*) from pg_policy p where p.polrelid = c.oid and p.polname in ('ft_self_read','ft_self_create','ft_self_edit')) <> 3)
      then 'Run B04 01_owner_access.sql'
    when t.category = 'b05_metadata_table' and (not has_table_privilege('authenticated', c.oid, 'SELECT') or not has_table_privilege('authenticated', c.oid, 'INSERT'))
      then 'Run B05 01_storage.sql or B09.2 02_fix_permissions.sql (missing SELECT/INSERT grants causing 42501)'
    when t.category = 'b05_metadata_table' and (select count(*) from pg_policy p where p.polrelid = c.oid and p.polname in ('ft05_read','ft05_insert')) <> 2
      then 'Run B05 01_storage.sql or B09.2 02_fix_permissions.sql (missing ft05_read/ft05_insert policies)'
    when t.item_name = 'ft_documents' and not exists(select 1 from information_schema.columns where table_schema='public' and table_name='ft_documents' and column_name='local_id')
      then 'Refined B03 columns (local_id, client_status) not present; run B09.2 02_fix_permissions.sql if using refined app sync'
    when t.item_name = 'ft_evidence' and not exists(select 1 from information_schema.columns where table_schema='public' and table_name='ft_evidence' and column_name='requirement_status')
      then 'Refined B03 columns (local_id, requirement_status, evidence_status, thumbnail_path) not present; run B09.2 02_fix_permissions.sql if using refined app sync'
    else 'OK'
  end as recommended_action
from table_checks t
left join pg_class c on c.relname = t.item_name and c.relnamespace = 'public'::regnamespace and c.relkind = 'r'

union all

select
  'bucket' as scope,
  w.id as object_name,
  case
    when b.id is null then 'FAIL'
    when b.public is distinct from false then 'FAIL'
    when b.file_size_limit is null or b.file_size_limit not between 10000000 and 10485760 then 'WARNING'
    when b.allowed_mime_types is null or not (b.allowed_mime_types @> w.mimes and w.mimes @> b.allowed_mime_types) then 'FAIL'
    else 'PASS'
  end as status,
  case
    when b.id is null then 'Create private bucket in Supabase Storage'
    when b.public is distinct from false then 'Set bucket Public = OFF'
    when b.file_size_limit is null or b.file_size_limit not between 10000000 and 10485760 then 'Set file size limit to 10 MB (10000000-10485760 bytes)'
    when b.allowed_mime_types is null or not (b.allowed_mime_types @> w.mimes and w.mimes @> b.allowed_mime_types) then 'Restrict allowed MIME types per B05 README'
    else 'OK'
  end as recommended_action
from bucket_checks w
left join storage.buckets b on b.id = w.id

union all

select
  'storage_rls' as scope,
  'storage.objects' as object_name,
  case
    when not (select relrowsecurity from pg_class where oid = 'storage.objects'::regclass) then 'FAIL'
    when (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname in ('ft05_read','ft05_insert')) <> 2 then 'FAIL'
    else 'PASS'
  end as status,
  case
    when not (select relrowsecurity from pg_class where oid = 'storage.objects'::regclass) then 'Enable RLS on storage.objects'
    when (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname in ('ft05_read','ft05_insert')) <> 2
      then 'Run B05 01_storage.sql or B09.2 02_fix_permissions.sql to add ft05_read/ft05_insert on storage.objects'
    else 'OK'
  end as recommended_action

union all

select
  'rpc' as scope,
  r.fn_name as object_name,
  case
    when p.oid is null then 'FAIL'
    when not p.prosecdef then 'FAIL'
    when has_function_privilege('anon', p.oid, 'EXECUTE') then 'FAIL'
    when not has_function_privilege('authenticated', p.oid, 'EXECUTE') then 'FAIL'
    else 'PASS'
  end as status,
  case
    when p.oid is null then 'Deploy RPC via B06/B07/B08/B09 SQL or B09.2 02_fix_permissions.sql'
    when not p.prosecdef then 'Ensure SECURITY DEFINER with search_path = pg_catalog, public'
    when has_function_privilege('anon', p.oid, 'EXECUTE') then 'Revoke EXECUTE from anon/public'
    when not has_function_privilege('authenticated', p.oid, 'EXECUTE') then 'Grant EXECUTE to authenticated'
    else 'OK'
  end as recommended_action
from rpc_checks r
left join pg_proc p on p.proname = r.fn_name and p.pronamespace = 'public'::regnamespace
order by scope, object_name;
