-- B12: Combined Food Knowledge & Trust Rating Engine (FOODTRUST_RATING_V1)
-- Prerequisites: B03–B09, B10.1–B10.5, B11.1–B11.2.
-- Do NOT execute remote migrations automatically.

begin;
set local search_path = pg_catalog, public;
set local lock_timeout = '5s';

create table if not exists public.ft_rating_configs (
  rating_version text primary key,
  exam_weight numeric(5,2) not null default 50 check (exam_weight > 0),
  hygiene_weight numeric(5,2) not null default 25 check (hygiene_weight > 0),
  evidence_weight numeric(5,2) not null default 15 check (evidence_weight > 0),
  registration_weight numeric(5,2) not null default 10 check (registration_weight > 0),
  qualifying_minimum_score numeric(5,2) not null default 50 check (qualifying_minimum_score > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.ft_rating_configs (
  rating_version, exam_weight, hygiene_weight, evidence_weight, registration_weight, qualifying_minimum_score, active
) values (
  'FOODTRUST_RATING_V1', 50, 25, 15, 10, 50, true
)
on conflict (rating_version) do nothing;

create table if not exists public.ft_rating_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  business_id uuid not null,
  assessment_id uuid,
  exam_attempt_id uuid references public.ft_exam_sessions(id) on delete restrict,
  rating_version text not null references public.ft_rating_configs(rating_version),
  examination_score numeric(5,2) not null check (examination_score >= 0 and examination_score <= 50),
  hygiene_score numeric(5,2) not null check (hygiene_score >= 0 and hygiene_score <= 25),
  evidence_score numeric(5,2) not null check (evidence_score >= 0 and evidence_score <= 15),
  registration_score numeric(5,2) not null check (registration_score >= 0 and registration_score <= 10),
  overall_score numeric(5,2) not null check (overall_score >= 0 and overall_score <= 100),
  star_rating integer not null check (star_rating >= 0 and star_rating <= 5),
  eligibility_status text not null check (
    eligibility_status in (
      'INCOMPLETE',
      'CALCULATING',
      'PROVISIONAL',
      'UNDER_REVIEW',
      'QUALIFIED',
      'NOT_QUALIFIED',
      'SUPERSEDED',
      'REVOKED'
    )
  ),
  source_revision text not null,
  calculation_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(calculation_snapshot) = 'object'),
  calculated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (owner_id, business_id) references public.ft_businesses(owner_id, id) on delete restrict,
  constraint ft_rating_snapshots_owner_biz_rev_uq unique (owner_id, business_id, rating_version, source_revision)
);

create index if not exists ft_rating_snapshots_owner_biz_idx
  on public.ft_rating_snapshots (owner_id, business_id, calculated_at desc);

alter table public.ft_rating_configs enable row level security;
alter table public.ft_rating_snapshots enable row level security;

drop policy if exists ft_rating_configs_select on public.ft_rating_configs;
create policy ft_rating_configs_select
  on public.ft_rating_configs
  for select
  to authenticated
  using (true);

drop policy if exists ft_rating_snapshots_owner_select on public.ft_rating_snapshots;
create policy ft_rating_snapshots_owner_select
  on public.ft_rating_snapshots
  for select
  to authenticated
  using (owner_id = auth.uid());

revoke all on table public.ft_rating_configs from anon, authenticated;
grant select on table public.ft_rating_configs to authenticated;

-- Mobile clients cannot directly INSERT, UPDATE, or DELETE rating snapshots.
revoke all on table public.ft_rating_snapshots from anon, authenticated;
grant select on table public.ft_rating_snapshots to authenticated;

create or replace function public.ft_compute_star_rating_v1(p_score numeric)
returns integer
language plpgsql
immutable
as $$
declare
  v_hundredths integer;
begin
  if p_score is null or p_score <= 0 then
    return 0;
  end if;
  v_hundredths := floor(least(100, greatest(0, p_score)) * 100)::integer;
  if v_hundredths >= 9000 then return 5;
  elsif v_hundredths >= 8000 then return 4;
  elsif v_hundredths >= 7000 then return 3;
  elsif v_hundredths >= 6000 then return 2;
  elsif v_hundredths >= 5000 then return 1;
  else return 0;
  end if;
end;
$$;

create or replace function public.ft_calculate_rating_v1(
  p_business_id uuid,
  p_assessment_id uuid default null,
  p_exam_session_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_cfg record;
  v_exam record;
  v_exam_score numeric(5,2) := 0;
  v_hygiene_score numeric(5,2) := 0;
  v_evidence_score numeric(5,2) := 0;
  v_reg_score numeric(5,2) := 0;
  v_overall numeric(5,2) := 0;
  v_stars integer := 0;
  v_status text := 'INCOMPLETE';
  v_ans_total integer := 0;
  v_ev_total integer := 0;
  v_ev_captured integer := 0;
  v_ev_rejected integer := 0;
  v_fssai_verified boolean := false;
  v_training_verified boolean := false;
  v_rev text;
  v_existing record;
  v_snap_id uuid;
  v_now timestamptz := now();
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

  select * into v_cfg
  from public.ft_rating_configs
  where rating_version = 'FOODTRUST_RATING_V1' and active = true;

  -- Latest eligible non-practice evaluated exam
  select r.* into v_exam
  from public.ft_exam_results r
  where r.owner_id = v_uid
    and r.business_id = p_business_id
    and (p_exam_session_id is null or r.exam_session_id = p_exam_session_id)
    and r.evaluation_status = 'EVALUATED'
    and r.is_practice_only = false
  order by r.evaluated_at desc
  limit 1;

  if found and v_exam.maximum_marks > 0 then
    v_exam_score := trunc(
      least(100, greatest(0, (v_exam.marks_obtained / v_exam.maximum_marks) * 100)) * v_cfg.exam_weight / 100,
      2
    );
  end if;

  -- Hygiene answers count
  if p_assessment_id is not null then
    select count(*) into v_ans_total
    from public.ft_answers a
    where a.owner_id = v_uid
      and a.business_id = p_business_id
      and a.assessment_id = p_assessment_id
      and a.active = true;

    if v_ans_total > 0 then
      v_hygiene_score := v_cfg.hygiene_weight;
    end if;

    select
      count(*) filter (where coalesce(e.metadata->>'superseded', 'false') <> 'true'),
      count(*) filter (
        where coalesce(e.metadata->>'superseded', 'false') <> 'true'
          and coalesce(e.metadata->>'requirement_status', 'captured') = 'captured'
      ),
      count(*) filter (
        where coalesce(e.metadata->>'superseded', 'false') <> 'true'
          and coalesce(e.metadata->>'evidence_status', '') in ('NEEDS_REVIEW', 'DUPLICATE_FLAGGED')
      )
    into v_ev_total, v_ev_captured, v_ev_rejected
    from public.ft_evidence e
    where e.owner_id = v_uid
      and e.business_id = p_business_id
      and e.assessment_id = p_assessment_id;

    if v_ev_total > 0 then
      v_evidence_score := trunc((v_ev_captured::numeric / v_ev_total::numeric) * v_cfg.evidence_weight, 2);
    end if;
  end if;

  -- Registration & training verification
  select exists(
    select 1 from public.ft_registrations reg
    where reg.owner_id = v_uid and reg.business_id = p_business_id
      and reg.verification_status = 'VERIFIED'
  ) into v_fssai_verified;

  select exists(
    select 1 from public.ft_documents doc
    where doc.owner_id = v_uid and doc.business_id = p_business_id
      and doc.category = 'fostac_certificate'
      and doc.verification_status = 'VERIFIED'
  ) into v_training_verified;

  v_reg_score := (case when v_fssai_verified then 7 else 0 end)
               + (case when v_training_verified then 3 else 0 end);

  v_overall := trunc(least(100, greatest(0, v_exam_score + v_hygiene_score + v_evidence_score + v_reg_score)), 2);

  if v_exam.id is null or v_ans_total = 0 or v_ev_total = 0 then
    v_status := 'INCOMPLETE';
    v_stars := 0;
  elsif v_exam.qualification_status in ('EVALUATION_FAILED', 'NEEDS_IMPROVEMENT') then
    v_status := 'NOT_QUALIFIED';
    v_stars := public.ft_compute_star_rating_v1(v_overall);
  elsif v_exam.qualification_status = 'UNDER_REVIEW' or v_exam.integrity_status = 'UNDER_REVIEW' or v_ev_rejected > 0 then
    v_status := 'UNDER_REVIEW';
    v_stars := public.ft_compute_star_rating_v1(v_overall);
  elsif v_overall < v_cfg.qualifying_minimum_score then
    v_status := 'NOT_QUALIFIED';
    v_stars := public.ft_compute_star_rating_v1(v_overall);
  else
    v_status := 'QUALIFIED';
    v_stars := public.ft_compute_star_rating_v1(v_overall);
  end if;

  v_rev := concat_ws(
    '|',
    'FOODTRUST_RATING_V1',
    coalesce(v_exam.exam_session_id::text, 'none'),
    coalesce(p_assessment_id::text, 'none'),
    v_overall::text,
    v_status
  );

  select * into v_existing
  from public.ft_rating_snapshots
  where owner_id = v_uid
    and business_id = p_business_id
    and rating_version = 'FOODTRUST_RATING_V1'
    and source_revision = v_rev;

  if found then
    return v_existing.calculation_snapshot;
  end if;

  update public.ft_rating_snapshots
  set eligibility_status = 'SUPERSEDED'
  where owner_id = v_uid
    and business_id = p_business_id
    and eligibility_status not in ('SUPERSEDED', 'REVOKED');

  v_snap_id := gen_random_uuid();

  insert into public.ft_rating_snapshots (
    id, owner_id, business_id, assessment_id, exam_attempt_id, rating_version,
    examination_score, hygiene_score, evidence_score, registration_score,
    overall_score, star_rating, eligibility_status, source_revision, calculation_snapshot, calculated_at
  ) values (
    v_snap_id, v_uid, p_business_id, p_assessment_id, v_exam.exam_session_id, 'FOODTRUST_RATING_V1',
    v_exam_score, v_hygiene_score, v_evidence_score, v_reg_score,
    v_overall, v_stars, v_status, v_rev,
    jsonb_build_object(
      'id', v_snap_id,
      'ownerId', v_uid,
      'businessId', p_business_id,
      'assessmentId', p_assessment_id,
      'examAttemptId', v_exam.exam_session_id,
      'ratingVersion', 'FOODTRUST_RATING_V1',
      'examinationScore', v_exam_score,
      'hygieneScore', v_hygiene_score,
      'evidenceScore', v_evidence_score,
      'registrationScore', v_reg_score,
      'rawOverallScore', v_overall,
      'overallScore', v_overall,
      'starRating', v_stars,
      'eligibilityStatus', v_status,
      'sourceRevision', v_rev,
      'isOfflineProvisional', false,
      'isDemoFixture', false,
      'isStale', false,
      'certificateReady', (v_status = 'QUALIFIED'),
      'calculatedAt', v_now,
      'createdAt', v_now
    ),
    v_now
  );

  return (
    select calculation_snapshot from public.ft_rating_snapshots where id = v_snap_id
  );
end;
$$;

create or replace function public.ft_get_latest_rating_v1(p_business_id uuid)
returns jsonb
language sql
security definer
set search_path = pg_catalog, public
as $$
  select calculation_snapshot
  from public.ft_rating_snapshots
  where owner_id = auth.uid()
    and business_id = p_business_id
    and eligibility_status <> 'SUPERSEDED'
  order by calculated_at desc
  limit 1;
$$;

revoke all on function public.ft_calculate_rating_v1(uuid, uuid, uuid) from public, anon;
grant execute on function public.ft_calculate_rating_v1(uuid, uuid, uuid) to authenticated;

revoke all on function public.ft_get_latest_rating_v1(uuid) from public, anon;
grant execute on function public.ft_get_latest_rating_v1(uuid) to authenticated;

commit;
