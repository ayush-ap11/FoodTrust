-- FoodTrust B14.3 — Premises Photography 80/20 Simplification
-- Reduces mandatory evidence denominator to 5 core photographs (4 for home_kitchen)
-- while keeping all remaining existing photographs as optional supporting evidence.
-- Safe, idempotent, non-destructive: preserves all existing ft_evidence rows and certificates.

begin;

create or replace function public.ft_mandatory_evidence_ids_v1(p_business_id uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_is_home_kitchen boolean := false;
begin
  select (
    coalesce(b.establishment_type, '') = 'home_kitchen'
    or exists (
      select 1 from public.ft_categories c
      where c.business_id = b.id
        and c.category_id = 'home_kitchen'
    )
  )
  into v_is_home_kitchen
  from public.ft_businesses b
  where b.id = p_business_id;

  if coalesce(v_is_home_kitchen, false) then
    return array[
      'PREPARATION_AREA',
      'FOOD_STORAGE',
      'COOKING_UTENSILS',
      'WATER_SOURCE'
    ];
  end if;

  return array[
    'SHOP_EXTERIOR',
    'PREPARATION_AREA',
    'FOOD_STORAGE',
    'COOKING_UTENSILS',
    'WATER_SOURCE'
  ];
end;
$$;

revoke all on function public.ft_mandatory_evidence_ids_v1(uuid) from public, anon;
grant execute on function public.ft_mandatory_evidence_ids_v1(uuid) to authenticated;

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
  v_mandatory_ids text[];
  v_ev_na integer := 0;
  v_ev_total integer := 5;
  v_ev_captured integer := 0;
  v_ev_rejected integer := 0;
  v_ev_missing integer := 5;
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

  v_mandatory_ids := public.ft_mandatory_evidence_ids_v1(p_business_id);
  v_ev_total := coalesce(array_length(v_mandatory_ids, 1), 5);
  v_ev_missing := v_ev_total;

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

  -- Hygiene answers & mandatory premises evidence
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
      count(distinct e.requirement_id) filter (
        where e.requirement_id = any(v_mandatory_ids)
          and coalesce(e.metadata->>'superseded', 'false') <> 'true'
          and coalesce(e.metadata->>'requirement_status', e.requirement_status, 'captured') = 'not_applicable'
      ),
      count(distinct e.requirement_id) filter (
        where e.requirement_id = any(v_mandatory_ids)
          and coalesce(e.metadata->>'superseded', 'false') <> 'true'
          and coalesce(e.metadata->>'requirement_status', e.requirement_status, 'captured') in ('captured', 'location_unavailable')
          and coalesce(e.metadata->>'evidence_status', e.evidence_status, '') not in ('NEEDS_REVIEW', 'DUPLICATE_FLAGGED')
      ),
      count(*) filter (
        where coalesce(e.metadata->>'superseded', 'false') <> 'true'
          and (
            coalesce(e.metadata->>'evidence_status', e.evidence_status, '') in ('NEEDS_REVIEW', 'DUPLICATE_FLAGGED')
            or coalesce(e.metadata->>'requirement_status', e.requirement_status, '') = 'needs_retake'
          )
      )
    into v_ev_na, v_ev_captured, v_ev_rejected
    from public.ft_evidence e
    where e.owner_id = v_uid
      and e.business_id = p_business_id
      and e.assessment_id = p_assessment_id;

    v_ev_total := greatest(0, coalesce(array_length(v_mandatory_ids, 1), 5) - v_ev_na);
    v_ev_missing := greatest(0, v_ev_total - v_ev_captured);

    if v_ev_total > 0 then
      v_evidence_score := trunc(
        least(1, greatest(0, v_ev_captured::numeric / v_ev_total::numeric)) * v_cfg.evidence_weight,
        2
      );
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
  v_stars := public.ft_compute_star_rating_v1(v_overall);

  if v_exam.id is null or v_ans_total = 0 or v_ev_missing > 0 then
    v_status := 'INCOMPLETE';
  elsif v_exam.qualification_status in ('EVALUATION_FAILED', 'NEEDS_IMPROVEMENT') then
    v_status := 'NOT_QUALIFIED';
  elsif v_exam.qualification_status = 'UNDER_REVIEW' or v_exam.integrity_status = 'UNDER_REVIEW' or v_ev_rejected > 0 then
    v_status := 'UNDER_REVIEW';
  elsif v_overall < v_cfg.qualifying_minimum_score then
    v_status := 'NOT_QUALIFIED';
  else
    v_status := 'QUALIFIED';
  end if;

  v_rev := concat_ws(
    '|',
    'FOODTRUST_RATING_V1',
    '2026.12-b143',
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

commit;
