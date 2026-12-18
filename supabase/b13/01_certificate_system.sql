-- B13: Digital Certificate Issuance & Metadata System
-- Prerequisites: B03–B12 migrations.
-- Reuses existing private storage bucket: digital-certificates.
-- Do NOT execute remote migrations automatically.

begin;
set local search_path = pg_catalog, public;
set local lock_timeout = '5s';

create sequence if not exists public.ft_certificate_seq start with 1001 increment by 1;

create table if not exists public.ft_certificates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  business_id uuid not null,
  rating_snapshot_id uuid not null references public.ft_rating_snapshots(id) on delete restrict,
  certificate_number text not null unique,
  template_version text not null default 'FOODTRUST_CERT_V1',
  rating_version text not null references public.ft_rating_configs(rating_version),
  source_revision text not null,
  star_rating integer not null check (star_rating >= 1 and star_rating <= 5),
  overall_score numeric(5,2) not null check (overall_score >= 50 and overall_score <= 100),
  business_name_snapshot text not null,
  owner_name_snapshot text not null,
  registration_status_snapshot text not null default 'not_provided',
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'ISSUED' check (
    status in ('DEMO', 'PENDING', 'ISSUED', 'EXPIRED', 'SUPERSEDED', 'REVOKED', 'GENERATION_FAILED')
  ),
  storage_path text,
  pdf_sha256 text,
  signature_status text not null default 'UNSIGNED_PROTOTYPE' check (
    signature_status in ('UNSIGNED_PROTOTYPE', 'DEMO_MARK_ONLY', 'DIGEST_RECORDED', 'CRYPTOGRAPHICALLY_SIGNED')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (owner_id, business_id) references public.ft_businesses(owner_id, id) on delete restrict,
  constraint ft_certificates_owner_biz_snapshot_uq unique (owner_id, business_id, rating_snapshot_id)
);

create index if not exists ft_certificates_owner_biz_idx
  on public.ft_certificates (owner_id, business_id, issued_at desc);

alter table public.ft_certificates enable row level security;

drop policy if exists ft_certificates_owner_select on public.ft_certificates;
create policy ft_certificates_owner_select
  on public.ft_certificates
  for select
  to authenticated
  using (owner_id = auth.uid());

-- Mobile clients cannot directly INSERT, UPDATE, or DELETE certificates.
revoke all on table public.ft_certificates from anon, authenticated;
grant select on table public.ft_certificates to authenticated;

create or replace function public.ft_issue_certificate_v1(
  p_business_id uuid,
  p_rating_snapshot_id uuid default null,
  p_language text default 'en'
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_rating record;
  v_existing record;
  v_biz_name text := 'FoodTrust Business';
  v_owner_name text := 'Business Owner';
  v_reg_status text := 'not_provided';
  v_cert_id uuid;
  v_cert_number text;
  v_seq bigint;
  v_now timestamptz := now();
  v_exp timestamptz := v_now + interval '12 months';
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  if not exists (
    select 1 from public.ft_businesses b
    where b.id = p_business_id and b.owner_id = v_uid
  ) then
    raise exception 'BUSINESS_NOT_FOUND';
  end if;

  select * into v_rating
  from public.ft_rating_snapshots s
  where s.owner_id = v_uid
    and s.business_id = p_business_id
    and (p_rating_snapshot_id is null or s.id = p_rating_snapshot_id)
    and s.eligibility_status not in ('SUPERSEDED', 'REVOKED')
  order by s.calculated_at desc
  limit 1;

  if not found then
    raise exception 'RATING_SNAPSHOT_NOT_FOUND';
  end if;

  if v_rating.eligibility_status <> 'QUALIFIED'
     or coalesce((v_rating.calculation_snapshot->>'certificateReady')::boolean, false) <> true
     or v_rating.star_rating < 1
  then
    raise exception 'CERTIFICATE_NOT_ELIGIBLE';
  end if;

  -- Idempotent return if already issued for this exact rating snapshot
  select * into v_existing
  from public.ft_certificates c
  where c.owner_id = v_uid
    and c.business_id = p_business_id
    and c.rating_snapshot_id = v_rating.id;

  if found then
    return jsonb_build_object(
      'id', v_existing.id,
      'ownerId', v_existing.owner_id,
      'businessId', v_existing.business_id,
      'ratingSnapshotId', v_existing.rating_snapshot_id,
      'certificateNumber', v_existing.certificate_number,
      'templateVersion', v_existing.template_version,
      'ratingVersion', v_existing.rating_version,
      'sourceRevision', v_existing.source_revision,
      'starRating', v_existing.star_rating,
      'overallScore', v_existing.overall_score,
      'businessNameSnapshot', v_existing.business_name_snapshot,
      'ownerNameSnapshot', v_existing.owner_name_snapshot,
      'registrationStatusSnapshot', v_existing.registration_status_snapshot,
      'issuedAt', v_existing.issued_at,
      'expiresAt', v_existing.expires_at,
      'status', v_existing.status,
      'storagePath', v_existing.storage_path,
      'pdfSha256', v_existing.pdf_sha256,
      'signatureStatus', v_existing.signature_status,
      'isDemo', false,
      'language', coalesce(nullif(p_language, ''), 'en'),
      'createdAt', v_existing.created_at,
      'updatedAt', v_existing.updated_at
    );
  end if;

  -- Mark prior issued certificates as SUPERSEDED (never delete history)
  update public.ft_certificates
  set status = 'SUPERSEDED', updated_at = v_now
  where owner_id = v_uid
    and business_id = p_business_id
    and status = 'ISSUED';

  select coalesce(nullif(btrim(to_jsonb(b)->>'business_name'), ''), 'FoodTrust Business')
  into v_biz_name
  from public.ft_businesses b
  where b.id = p_business_id and b.owner_id = v_uid;

  select coalesce(nullif(btrim(to_jsonb(p)->>'full_name'), ''), 'Business Owner')
  into v_owner_name
  from public.ft_profiles p
  where p.owner_id = v_uid
  limit 1;

  select case
    when reg.verification_status = 'VERIFIED' then 'fssai_verified'
    when reg.verification_status = 'PENDING_REVIEW' then 'verification_pending'
    when reg.verification_status = 'SAVED_LOCALLY' then 'fssai_submitted'
    else 'not_provided'
  end
  into v_reg_status
  from public.ft_registrations reg
  where reg.owner_id = v_uid and reg.business_id = p_business_id
  limit 1;

  v_seq := nextval('public.ft_certificate_seq');
  v_cert_number := 'FT-' || to_char(v_now at time zone 'Asia/Kolkata', 'YYYY') || '-' ||
    upper(lpad(to_hex(v_seq), 8, '0'));
  v_cert_id := gen_random_uuid();

  insert into public.ft_certificates (
    id, owner_id, business_id, rating_snapshot_id, certificate_number,
    template_version, rating_version, source_revision, star_rating, overall_score,
    business_name_snapshot, owner_name_snapshot, registration_status_snapshot,
    issued_at, expires_at, status, signature_status, created_at, updated_at
  ) values (
    v_cert_id, v_uid, p_business_id, v_rating.id, v_cert_number,
    'FOODTRUST_CERT_V1', v_rating.rating_version, v_rating.source_revision,
    v_rating.star_rating, v_rating.overall_score,
    coalesce(v_biz_name, 'FoodTrust Business'),
    coalesce(v_owner_name, 'Business Owner'),
    coalesce(v_reg_status, 'not_provided'),
    v_now, v_exp, 'ISSUED', 'UNSIGNED_PROTOTYPE', v_now, v_now
  );

  return jsonb_build_object(
    'id', v_cert_id,
    'ownerId', v_uid,
    'businessId', p_business_id,
    'ratingSnapshotId', v_rating.id,
    'certificateNumber', v_cert_number,
    'templateVersion', 'FOODTRUST_CERT_V1',
    'ratingVersion', v_rating.rating_version,
    'sourceRevision', v_rating.source_revision,
    'starRating', v_rating.star_rating,
    'overallScore', v_rating.overall_score,
    'businessNameSnapshot', coalesce(v_biz_name, 'FoodTrust Business'),
    'ownerNameSnapshot', coalesce(v_owner_name, 'Business Owner'),
    'registrationStatusSnapshot', coalesce(v_reg_status, 'not_provided'),
    'issuedAt', v_now,
    'expiresAt', v_exp,
    'status', 'ISSUED',
    'storagePath', null,
    'pdfSha256', null,
    'signatureStatus', 'UNSIGNED_PROTOTYPE',
    'isDemo', false,
    'language', coalesce(nullif(p_language, ''), 'en'),
    'createdAt', v_now,
    'updatedAt', v_now
  );
end;
$$;

create or replace function public.ft_get_latest_certificate_v1(p_business_id uuid)
returns jsonb
language sql
security definer
set search_path = pg_catalog, public
as $$
  select jsonb_build_object(
    'id', c.id,
    'ownerId', c.owner_id,
    'businessId', c.business_id,
    'ratingSnapshotId', c.rating_snapshot_id,
    'certificateNumber', c.certificate_number,
    'templateVersion', c.template_version,
    'ratingVersion', c.rating_version,
    'sourceRevision', c.source_revision,
    'starRating', c.star_rating,
    'overallScore', c.overall_score,
    'businessNameSnapshot', c.business_name_snapshot,
    'ownerNameSnapshot', c.owner_name_snapshot,
    'registrationStatusSnapshot', c.registration_status_snapshot,
    'issuedAt', c.issued_at,
    'expiresAt', c.expires_at,
    'status', case when c.status = 'ISSUED' and c.expires_at < now() then 'EXPIRED' else c.status end,
    'storagePath', c.storage_path,
    'pdfSha256', c.pdf_sha256,
    'signatureStatus', c.signature_status,
    'isDemo', false,
    'language', 'en',
    'createdAt', c.created_at,
    'updatedAt', c.updated_at
  )
  from public.ft_certificates c
  where c.owner_id = auth.uid()
    and c.business_id = p_business_id
    and c.status <> 'SUPERSEDED'
  order by c.issued_at desc
  limit 1;
$$;

create or replace function public.ft_record_certificate_pdf_digest_v1(
  p_certificate_id uuid,
  p_pdf_sha256 text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED';
  end if;
  if p_pdf_sha256 is null or p_pdf_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_PDF_SHA256';
  end if;

  update public.ft_certificates
  set pdf_sha256 = p_pdf_sha256,
      signature_status = case
        when signature_status = 'CRYPTOGRAPHICALLY_SIGNED' then signature_status
        else 'DIGEST_RECORDED'
      end,
      updated_at = now()
  where id = p_certificate_id
    and owner_id = v_uid;

  if not found then
    raise exception 'CERTIFICATE_NOT_FOUND';
  end if;
end;
$$;

revoke all on function public.ft_issue_certificate_v1(uuid, uuid, text) from public, anon;
grant execute on function public.ft_issue_certificate_v1(uuid, uuid, text) to authenticated;

revoke all on function public.ft_get_latest_certificate_v1(uuid) from public, anon;
grant execute on function public.ft_get_latest_certificate_v1(uuid) to authenticated;

revoke all on function public.ft_record_certificate_pdf_digest_v1(uuid, text) from public, anon;
grant execute on function public.ft_record_certificate_pdf_digest_v1(uuid, text) to authenticated;

commit;
