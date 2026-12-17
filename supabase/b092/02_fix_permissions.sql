-- B09.2 Minimal Corrective Migration (Idempotent, DEV ONLY)
-- Safe for partially applied B03/B04/B05/B06/B07/B08/B09 states.
-- Preserves existing valid policies, tables, and records. Never weakens RLS or unlocks ft_reviews.
begin;
set local search_path = pg_catalog, public;
set local lock_timeout = '5s';

-- 1. Ensure refined B03 columns exist if original unrefined B03 was applied
alter table public.ft_profiles
  add column if not exists is_completed boolean not null default false;

alter table public.ft_businesses
  add column if not exists needs_schedule_confirmation boolean not null default false,
  add column if not exists schedule_preferences jsonb not null default '{}'::jsonb,
  add column if not exists onboarding_subview text,
  add column if not exists accuracy_confirmed boolean not null default false;

alter table public.ft_registrations
  add column if not exists client_status text not null default 'NOT_PROVIDED',
  add column if not exists accuracy_confirmed boolean not null default false,
  add column if not exists last_step text;

alter table public.ft_documents
  add column if not exists local_id text,
  add column if not exists client_status text not null default 'SAVED_LOCALLY';

alter table public.ft_assessments
  add column if not exists local_id text,
  add column if not exists premises_local_id text,
  add column if not exists completed_categories text[] not null default '{}',
  add column if not exists linked_evidence_ids text[] not null default '{}',
  add column if not exists premises_status text,
  add column if not exists premises_last_step text,
  add column if not exists started_at timestamptz;

alter table public.ft_answers
  add column if not exists question_version integer not null default 1,
  add column if not exists answered_at timestamptz;

alter table public.ft_evidence
  add column if not exists local_id text,
  add column if not exists requirement_status text not null default 'not_started',
  add column if not exists evidence_status text not null default 'SAVED_LOCALLY',
  add column if not exists thumbnail_path text;

-- Ensure unique constraints for idempotent local_id sync if missing
do $uniq$
begin
  if not exists (
    select 1 from pg_constraint where conrelid = 'public.ft_documents'::regclass and conname = 'ft_documents_owner_id_business_id_local_id_key'
  ) then
    alter table public.ft_documents add constraint ft_documents_owner_id_business_id_local_id_key unique (owner_id, business_id, local_id);
  end if;
  if not exists (
    select 1 from pg_constraint where conrelid = 'public.ft_assessments'::regclass and conname = 'ft_assessments_owner_id_business_id_local_id_key'
  ) then
    alter table public.ft_assessments add constraint ft_assessments_owner_id_business_id_local_id_key unique (owner_id, business_id, local_id);
  end if;
  if not exists (
    select 1 from pg_constraint where conrelid = 'public.ft_evidence'::regclass and conname = 'ft_evidence_owner_id_business_id_local_id_key'
  ) then
    alter table public.ft_evidence add constraint ft_evidence_owner_id_business_id_local_id_key unique (owner_id, business_id, local_id);
  end if;
end $uniq$;

-- 2. Ensure B04 update grants include refined columns on owner tables (never ft_reviews)
grant select, insert, update (is_completed) on public.ft_profiles to authenticated;
grant select, insert, update (needs_schedule_confirmation, schedule_preferences, onboarding_subview, accuracy_confirmed) on public.ft_businesses to authenticated;
grant select, insert, update (client_status, accuracy_confirmed, last_step) on public.ft_registrations to authenticated;
grant select, insert, update (premises_local_id, completed_categories, linked_evidence_ids, premises_status, premises_last_step, started_at) on public.ft_assessments to authenticated;
grant select, insert, update (question_version, answered_at) on public.ft_answers to authenticated;

-- 3. Ensure B05 storage.objects policies exist (preserve if already created)
do $storage_pol$
begin
  if not exists (
    select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='ft05_insert'
  ) then
    execute $sql$
      create policy ft05_insert on storage.objects for insert to authenticated with check (
        owner_id=(select auth.uid())::text and split_part(objects.name,'/',1)=(select auth.uid())::text
        and exists(select 1 from public.ft_businesses b where b.owner_id=(select auth.uid()) and b.id::text=split_part(objects.name,'/',2))
        and (
          (bucket_id in ('registration-documents','training-certificates')
            and name ~ '^[0-9a-f-]+/[0-9a-f-]+/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}[.](jpg|png|pdf)$')
          or (bucket_id='premises-evidence'
            and name ~ '^[0-9a-f-]+/[0-9a-f-]+/[0-9a-f-]+/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}[.]jpg$'
            and exists(select 1 from public.ft_assessments a where a.owner_id=(select auth.uid()) and a.business_id::text=split_part(objects.name,'/',2) and a.id::text=split_part(objects.name,'/',3)))
        )
      )
    $sql$;
  end if;

  if not exists (
    select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='ft05_read'
  ) then
    execute $sql$
      create policy ft05_read on storage.objects for select to authenticated using (
        bucket_id in ('registration-documents','training-certificates','premises-evidence')
        and owner_id=(select auth.uid())::text and split_part(objects.name,'/',1)=(select auth.uid())::text
        and exists(select 1 from public.ft_businesses b where b.owner_id=(select auth.uid()) and b.id::text=split_part(objects.name,'/',2))
      )
    $sql$;
  end if;
end $storage_pol$;

-- 4. Resolve 42501 on ft_documents and ft_evidence (B05 least-privilege SELECT, INSERT + owner RLS)
alter table public.ft_documents enable row level security;
alter table public.ft_evidence enable row level security;
revoke all on table public.ft_documents, public.ft_evidence from public, anon;
grant select, insert on public.ft_documents, public.ft_evidence to authenticated;

do $meta_pol$
begin
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='ft_documents' and policyname='ft05_read'
  ) then
    create policy ft05_read on public.ft_documents for select to authenticated using (owner_id=(select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='ft_documents' and policyname='ft05_insert'
  ) then
    create policy ft05_insert on public.ft_documents for insert to authenticated with check (
      owner_id=(select auth.uid()) and bucket in ('registration-documents','training-certificates')
      and split_part(object_path,'/',1)=owner_id::text and split_part(object_path,'/',2)=business_id::text
      and size_bytes between 1 and 10485760
      and mime=case split_part(object_path,'.',2) when 'jpg' then 'image/jpeg' when 'png' then 'image/png' when 'pdf' then 'application/pdf' end
      and exists(select 1 from storage.objects o where o.name=ft_documents.object_path and o.bucket_id=ft_documents.bucket and o.owner_id=ft_documents.owner_id::text)
    );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='ft_evidence' and policyname='ft05_read'
  ) then
    create policy ft05_read on public.ft_evidence for select to authenticated using (owner_id=(select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='ft_evidence' and policyname='ft05_insert'
  ) then
    create policy ft05_insert on public.ft_evidence for insert to authenticated with check (
      owner_id=(select auth.uid()) and (
        (response in ('unavailable','not_applicable','pending') and bucket is null and object_path is null)
        or (response='captured' and bucket='premises-evidence'
          and split_part(object_path,'/',1)=owner_id::text and split_part(object_path,'/',2)=business_id::text
          and split_part(object_path,'/',3)=assessment_id::text
          and exists(select 1 from storage.objects o where o.name=ft_evidence.object_path and o.bucket_id=ft_evidence.bucket and o.owner_id=ft_evidence.owner_id::text))
      )
    );
  end if;
end $meta_pol$;

commit;
