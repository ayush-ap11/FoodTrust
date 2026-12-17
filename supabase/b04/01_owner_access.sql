-- DEV ONLY. Tailored to supabase/b03/01_schema.sql.
-- Run the complete transaction once. Stops on different B03 columns, keys, grants or policies.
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

do $pre$
declare r record;
begin
 for r in select oid,relname,relrowsecurity from pg_class where relnamespace='public'::regnamespace and relname in ('ft_profiles','ft_businesses','ft_hours','ft_categories','ft_foods','ft_registrations','ft_documents','ft_assessments','ft_answers','ft_evidence','ft_reviews')
 loop
 if not r.relrowsecurity or exists(select from pg_policy where polrelid=r.oid)
 or has_any_column_privilege('authenticated',r.oid,'SELECT,INSERT,UPDATE,REFERENCES')
 or has_any_column_privilege('anon',r.oid,'SELECT,INSERT,UPDATE,REFERENCES')
 or has_table_privilege('authenticated',r.oid,'DELETE,TRUNCATE,TRIGGER')
 or has_table_privilege('anon',r.oid,'DELETE,TRUNCATE,TRIGGER')
 then raise exception 'Expected locked B03 table: %',r.relname; end if;
 end loop;
end $pre$;

grant select, insert, update (full_name, phone, email, locale, adult_confirmed, role_id, experience_id, training_status, fostac_status, is_completed) on public.ft_profiles to authenticated;
create policy ft_self_read on public.ft_profiles for select to authenticated using (owner_id=(select auth.uid()));
create policy ft_self_create on public.ft_profiles for insert to authenticated with check (owner_id=(select auth.uid()));
create policy ft_self_edit on public.ft_profiles for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

grant select, insert, update (name, establishment_type, established_year, handlers, customer_volume, preparation_location, services, address, pin, dietary_id, practices, schedule_mode, needs_schedule_confirmation, schedule_preferences, onboarding_step, onboarding_subview, accuracy_confirmed, completed_at) on public.ft_businesses to authenticated;
create policy ft_self_read on public.ft_businesses for select to authenticated using (owner_id=(select auth.uid()));
create policy ft_self_create on public.ft_businesses for insert to authenticated with check (owner_id=(select auth.uid()));
create policy ft_self_edit on public.ft_businesses for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

grant select, insert, update (weekday, mode, opens, closes) on public.ft_hours to authenticated;
create policy ft_self_read on public.ft_hours for select to authenticated using (owner_id=(select auth.uid()));
create policy ft_self_create on public.ft_hours for insert to authenticated with check (owner_id=(select auth.uid()));
create policy ft_self_edit on public.ft_hours for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

grant select, insert, update (category_id, is_primary, custom_label) on public.ft_categories to authenticated;
create policy ft_self_read on public.ft_categories for select to authenticated using (owner_id=(select auth.uid()));
create policy ft_self_create on public.ft_categories for insert to authenticated with check (owner_id=(select auth.uid()));
create policy ft_self_edit on public.ft_categories for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

grant select, insert, update (food_id, custom_label) on public.ft_foods to authenticated;
create policy ft_self_read on public.ft_foods for select to authenticated using (owner_id=(select auth.uid()));
create policy ft_self_create on public.ft_foods for insert to authenticated with check (owner_id=(select auth.uid()));
create policy ft_self_edit on public.ft_foods for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

grant select, insert, update (declaration, client_status, licence_number, registered_name, registered_address, issued_on, validity_mode, printed_expiry, application_reference, vendor_reference, authority, details, accuracy_confirmed, last_step, confirmed_at) on public.ft_registrations to authenticated;
create policy ft_self_read on public.ft_registrations for select to authenticated using (owner_id=(select auth.uid()));
create policy ft_self_create on public.ft_registrations for insert to authenticated with check (owner_id=(select auth.uid()));
create policy ft_self_edit on public.ft_registrations for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

grant select, insert, update (premises_local_id, questionnaire_version, state, current_question, applicable_ids, completed_categories, linked_evidence_ids, premises_status, premises_last_step, started_at, completed_at) on public.ft_assessments to authenticated;
create policy ft_self_read on public.ft_assessments for select to authenticated using (owner_id=(select auth.uid()));
create policy ft_self_create on public.ft_assessments for insert to authenticated with check (owner_id=(select auth.uid()));
create policy ft_self_edit on public.ft_assessments for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

grant select, insert, update (question_id, answer, question_version, answered_at, active) on public.ft_answers to authenticated;
create policy ft_self_read on public.ft_answers for select to authenticated using (owner_id=(select auth.uid()));
create policy ft_self_create on public.ft_answers for insert to authenticated with check (owner_id=(select auth.uid()));
create policy ft_self_edit on public.ft_answers for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

commit;
