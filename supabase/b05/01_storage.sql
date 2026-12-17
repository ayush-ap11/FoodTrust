-- B05 isolated dev project only. Tailored to supabase/b03/01_schema.sql and supabase/b04/01_owner_access.sql.
-- Run as one transaction after creating private buckets.
begin;
set local search_path = pg_catalog,public;
set local lock_timeout = '5s';

do $check$
declare bad text;
begin
 with expected(t,cols,keys) as (values
('ft_profiles','id:uuid!,owner_id:uuid!,local_id:text!,full_name:text,phone:text,email:text,locale:text,adult_confirmed:boolean,role_id:text,experience_id:text,training_status:text,fostac_status:text,is_completed:boolean!,created_at:timestamp with time zone!,updated_at:timestamp with time zone!,revision:bigint!','FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE RESTRICT;PRIMARY KEY (id);UNIQUE (owner_id, id);UNIQUE (owner_id, local_id)'),
('ft_businesses','id:uuid!,owner_id:uuid!,profile_id:uuid!,local_id:text!,name:text,establishment_type:text,established_year:integer,handlers:integer,customer_volume:jsonb,preparation_location:text,services:text[]!,address:jsonb!,pin:text,dietary_id:text,practices:jsonb!,schedule_mode:text,needs_schedule_confirmation:boolean!,schedule_preferences:jsonb!,onboarding_step:text,onboarding_subview:text,accuracy_confirmed:boolean!,completed_at:timestamp with time zone,created_at:timestamp with time zone!,updated_at:timestamp with time zone!,revision:bigint!','FOREIGN KEY (owner_id, profile_id) REFERENCES ft_profiles(owner_id, id);PRIMARY KEY (id);UNIQUE (owner_id, id);UNIQUE (owner_id, local_id)'),
('ft_hours','id:uuid!,owner_id:uuid!,business_id:uuid!,weekday:smallint!,mode:text!,opens:time without time zone,closes:time without time zone,created_at:timestamp with time zone!,updated_at:timestamp with time zone!,revision:bigint!','FOREIGN KEY (owner_id, business_id) REFERENCES ft_businesses(owner_id, id);PRIMARY KEY (id);UNIQUE (owner_id, business_id, id);UNIQUE (owner_id, business_id, weekday)'),
('ft_categories','id:uuid!,owner_id:uuid!,business_id:uuid!,category_id:text!,is_primary:boolean!,custom_label:text,created_at:timestamp with time zone!,updated_at:timestamp with time zone!,revision:bigint!','FOREIGN KEY (owner_id, business_id) REFERENCES ft_businesses(owner_id, id);PRIMARY KEY (id);UNIQUE (owner_id, business_id, category_id);UNIQUE (owner_id, business_id, id)'),
('ft_foods','id:uuid!,owner_id:uuid!,business_id:uuid!,food_id:text!,custom_label:text!,created_at:timestamp with time zone!,updated_at:timestamp with time zone!,revision:bigint!','FOREIGN KEY (owner_id, business_id) REFERENCES ft_businesses(owner_id, id);PRIMARY KEY (id);UNIQUE (owner_id, business_id, food_id, custom_label);UNIQUE (owner_id, business_id, id)'),
('ft_registrations','id:uuid!,owner_id:uuid!,business_id:uuid!,declaration:text!,client_status:text!,licence_number:text,registered_name:text,registered_address:jsonb,issued_on:date,validity_mode:text,printed_expiry:date,application_reference:text,vendor_reference:text,authority:text,details:jsonb!,accuracy_confirmed:boolean!,last_step:text,confirmed_at:timestamp with time zone,created_at:timestamp with time zone!,updated_at:timestamp with time zone!,revision:bigint!','FOREIGN KEY (owner_id, business_id) REFERENCES ft_businesses(owner_id, id);PRIMARY KEY (id);UNIQUE (owner_id, business_id);UNIQUE (owner_id, business_id, id)'),
('ft_documents','id:uuid!,owner_id:uuid!,business_id:uuid!,local_id:text,kind:text!,registration_id:uuid,original_name:text,client_status:text!,metadata:jsonb!,bucket:text!,object_path:text!,mime:text!,size_bytes:bigint!,created_at:timestamp with time zone!,updated_at:timestamp with time zone!,revision:bigint!','FOREIGN KEY (owner_id, business_id) REFERENCES ft_businesses(owner_id, id);FOREIGN KEY (owner_id, business_id, registration_id) REFERENCES ft_registrations(owner_id, business_id, id);PRIMARY KEY (id);UNIQUE (bucket, object_path);UNIQUE (owner_id, business_id, id);UNIQUE (owner_id, business_id, local_id)'),
('ft_assessments','id:uuid!,owner_id:uuid!,business_id:uuid!,local_id:text,premises_local_id:text,questionnaire_version:text,state:text!,current_question:text,applicable_ids:text[]!,completed_categories:text[]!,linked_evidence_ids:text[]!,premises_status:text,premises_last_step:text,started_at:timestamp with time zone,completed_at:timestamp with time zone,created_at:timestamp with time zone!,updated_at:timestamp with time zone!,revision:bigint!','FOREIGN KEY (owner_id, business_id) REFERENCES ft_businesses(owner_id, id);PRIMARY KEY (id);UNIQUE (owner_id, business_id, id);UNIQUE (owner_id, business_id, local_id)'),
('ft_answers','id:uuid!,owner_id:uuid!,business_id:uuid!,assessment_id:uuid!,question_id:text!,answer:jsonb!,question_version:integer!,answered_at:timestamp with time zone,active:boolean!,created_at:timestamp with time zone!,updated_at:timestamp with time zone!,revision:bigint!','FOREIGN KEY (owner_id, business_id) REFERENCES ft_businesses(owner_id, id);FOREIGN KEY (owner_id, business_id, assessment_id) REFERENCES ft_assessments(owner_id, business_id, id);PRIMARY KEY (id);UNIQUE (owner_id, business_id, assessment_id, question_id);UNIQUE (owner_id, business_id, id)'),
('ft_evidence','id:uuid!,owner_id:uuid!,business_id:uuid!,local_id:text,assessment_id:uuid!,requirement_id:text!,response:text!,requirement_status:text!,evidence_status:text!,reason:text,bucket:text,object_path:text,thumbnail_path:text,captured_at:timestamp with time zone,location_status:text,latitude:double precision,longitude:double precision,accuracy_m:double precision,location_at:timestamp with time zone,sha256:text,metadata:jsonb!,created_at:timestamp with time zone!,updated_at:timestamp with time zone!,revision:bigint!','FOREIGN KEY (owner_id, business_id) REFERENCES ft_businesses(owner_id, id);FOREIGN KEY (owner_id, business_id, assessment_id) REFERENCES ft_assessments(owner_id, business_id, id);PRIMARY KEY (id);UNIQUE (bucket, object_path);UNIQUE (owner_id, business_id, id);UNIQUE (owner_id, business_id, local_id)'),
('ft_reviews','id:uuid!,owner_id:uuid!,business_id:uuid!,registration_id:uuid!,decision:text!,reviewed_at:timestamp with time zone!,reviewed_version:bigint!,created_at:timestamp with time zone!,updated_at:timestamp with time zone!,revision:bigint!','FOREIGN KEY (owner_id, business_id) REFERENCES ft_businesses(owner_id, id);FOREIGN KEY (owner_id, business_id, registration_id) REFERENCES ft_registrations(owner_id, business_id, id);PRIMARY KEY (id);UNIQUE (owner_id, business_id, id)')
 ), actual as (select c.relname::text as t,
 (select string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||case when a.attnotnull then '!' else '' end,',' order by a.attnum)
 from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped) as cols,
 coalesce((select string_agg(pg_get_constraintdef(k.oid),';' order by pg_get_constraintdef(k.oid) collate "C") from pg_constraint k where k.conrelid=c.oid and k.contype in ('p','u','f') and k.convalidated),'') as keys
 from pg_class c where c.relnamespace='public'::regnamespace and c.relkind in ('r','p') and left(c.relname,3)='ft_')
 select string_agg(coalesce(a.t,e.t),', ') into bad
 from expected e full join actual a using(t)
 where a.cols is distinct from e.cols or a.keys is distinct from e.keys;
 if bad is not null then raise exception 'B03 structure differs. Compare the reviewed migration for %', bad; end if;
end $check$;

do $guard$
declare r record;
begin
 if exists(select from pg_policies where schemaname='storage' and tablename in ('objects','buckets')) then
 raise exception 'Existing storage policies. Stop and review. Do not remove them.'; end if;
 if (select count(*) from pg_policies where schemaname='public' and tablename in ('ft_businesses','ft_assessments') and policyname='ft_self_read')<>2 then raise exception 'Check B04 first'; end if;
 if not (select relrowsecurity from pg_class where oid='storage.objects'::regclass) then raise exception 'Storage RLS missing'; end if;
 for r in select oid,relrowsecurity from pg_class where oid in ('public.ft_documents'::regclass,'public.ft_evidence'::regclass,'public.ft_reviews'::regclass)
 loop
 if not r.relrowsecurity or exists(select from pg_policy where polrelid=r.oid)
 or has_any_column_privilege('anon',r.oid,'INSERT,UPDATE,SELECT,REFERENCES')
 or has_any_column_privilege('authenticated',r.oid,'INSERT,UPDATE,SELECT,REFERENCES')
 or has_table_privilege('anon',r.oid,'DELETE,TRUNCATE,TRIGGER')
 or has_table_privilege('authenticated',r.oid,'DELETE,TRUNCATE,TRIGGER')
 then raise exception 'Expected B04 locked metadata tables'; end if;
 end loop;
 if (with wanted(id,mimes) as (values
 ('registration-documents',array['image/jpeg','image/png','application/pdf']),
 ('training-certificates',array['image/jpeg','image/png','application/pdf']),
 ('premises-evidence',array['image/jpeg']),
 ('digital-certificates',array['application/pdf']))
 select count(*) from wanted w join storage.buckets b on w.id=b.id
 where b.public is false and b.file_size_limit between 10000000 and 10485760
 and b.allowed_mime_types @> w.mimes and w.mimes @> b.allowed_mime_types)<>4
 then raise exception 'Check private bucket names, file size limits and MIME restrictions'; end if;
end $guard$;

-- Only insert new objects via the Storage API. No overwrite, update, delete or certificate access.
create policy ft05_insert on storage.objects for insert to authenticated with check (
 owner_id=(select auth.uid())::text and split_part(objects.name,'/',1)=(select auth.uid())::text
 and exists(select 1 from public.ft_businesses b where b.owner_id=(select auth.uid()) and b.id::text=split_part(objects.name,'/',2))
 and (
 (bucket_id in ('registration-documents','training-certificates')
  and name ~ '^[0-9a-f-]+/[0-9a-f-]+/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}[.](jpg|png|pdf)$')
 or (bucket_id='premises-evidence'
  and name ~ '^[0-9a-f-]+/[0-9a-f-]+/[0-9a-f-]+/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}[.]jpg$'
  and exists(select 1 from public.ft_assessments a where a.owner_id=(select auth.uid()) and a.business_id::text=split_part(objects.name,'/',2) and a.id::text=split_part(objects.name,'/',3)))
 ));

create policy ft05_read on storage.objects for select to authenticated using (
 bucket_id in ('registration-documents','training-certificates','premises-evidence')
 and owner_id=(select auth.uid())::text and split_part(objects.name,'/',1)=(select auth.uid())::text
 and exists(select 1 from public.ft_businesses b where b.owner_id=(select auth.uid()) and b.id::text=split_part(objects.name,'/',2))
);

grant select,insert on public.ft_documents, public.ft_evidence to authenticated;
create policy ft05_read on public.ft_documents for select to authenticated using (owner_id=(select auth.uid()));
create policy ft05_read on public.ft_evidence for select to authenticated using (owner_id=(select auth.uid()));

create policy ft05_insert on public.ft_documents for insert to authenticated with check (
 owner_id=(select auth.uid()) and bucket in ('registration-documents','training-certificates')
 and split_part(object_path,'/',1)=owner_id::text and split_part(object_path,'/',2)=business_id::text
 and size_bytes between 1 and 10485760
 and mime=case split_part(object_path,'.',2) when 'jpg' then 'image/jpeg' when 'png' then 'image/png' when 'pdf' then 'application/pdf' end
 and exists(select 1 from storage.objects o where o.name=ft_documents.object_path and o.bucket_id=ft_documents.bucket and o.owner_id=ft_documents.owner_id::text)
);

create policy ft05_insert on public.ft_evidence for insert to authenticated with check (
 owner_id=(select auth.uid()) and (
 (response in ('unavailable','not_applicable','pending') and bucket is null and object_path is null and thumbnail_path is null)
 or (response='captured' and bucket='premises-evidence'
 and split_part(object_path,'/',1)=owner_id::text and split_part(object_path,'/',2)=business_id::text
 and split_part(object_path,'/',3)=assessment_id::text
 and exists(select 1 from storage.objects o where o.name=ft_evidence.object_path and o.bucket_id=ft_evidence.bucket and o.owner_id=ft_evidence.owner_id::text)
 and (thumbnail_path is null or (
   split_part(thumbnail_path,'/',1)=owner_id::text and split_part(thumbnail_path,'/',2)=business_id::text
   and split_part(thumbnail_path,'/',3)=assessment_id::text
   and exists(select 1 from storage.objects t where t.name=ft_evidence.thumbnail_path and t.bucket_id=ft_evidence.bucket and t.owner_id=ft_evidence.owner_id::text)
 )))
 ));

commit;
