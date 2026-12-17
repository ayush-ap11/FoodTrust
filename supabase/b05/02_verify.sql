-- After B05 expect four PASS rows. Configuration check, not a live upload test.
with wanted(id,mimes) as (values
 ('registration-documents',array['image/jpeg','image/png','application/pdf']),
 ('training-certificates',array['image/jpeg','image/png','application/pdf']),
 ('premises-evidence',array['image/jpeg']),
 ('digital-certificates',array['application/pdf'])
)
select w.id, case when b.id is null then 'MISSING'
 when b.public is distinct from false then 'CHECK PRIVACY'
 when b.file_size_limit is null or b.file_size_limit not between 10000000 and 10485760 then 'CHECK SIZE'
 when b.allowed_mime_types is null or not (b.allowed_mime_types @> w.mimes and w.mimes @> b.allowed_mime_types) then 'CHECK MIME'
 when (select count(*) from pg_policies where schemaname='storage' and tablename='objects')<>2
 or (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname in ('ft05_read','ft05_insert') and roles::text[] @> array['authenticated'])<>2 then 'CHECK OBJECT POLICIES'
 when (select count(*) from pg_policies where schemaname='public' and tablename in ('ft_documents','ft_evidence') and policyname in ('ft05_read','ft05_insert'))<>4
 or (select count(*) from pg_policies where schemaname='public' and tablename in ('ft_documents','ft_evidence','ft_reviews'))<>4 then 'CHECK METADATA POLICIES'
 when (select count(*) from pg_class where oid in ('storage.objects'::regclass,'public.ft_documents'::regclass,'public.ft_evidence'::regclass,'public.ft_reviews'::regclass) and relrowsecurity)<>4 then 'CHECK RLS'
 else 'PASS' end as status, b.file_size_limit,b.allowed_mime_types
from wanted w left join storage.buckets b on w.id=b.id order by w.id;
