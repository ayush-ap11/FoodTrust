-- B10.2: Examination Sessions, Assigned Questions, Persisted Randomization & Readiness Contract
-- Run in Supabase SQL Editor AFTER B03–B09 and B10.1 migrations.

begin;
set local search_path = pg_catalog, public;
set local lock_timeout = '5s';

-- Backend-controlled flag for development simulation (disabled by default in production)
alter table public.ft_exam_configs
  add column if not exists allow_dev_simulation boolean not null default false;

-- 1. Examination Sessions
create table if not exists public.ft_exam_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  business_id uuid not null,
  assessment_id uuid,
  bank_version text not null,
  configuration_version text not null references public.ft_exam_configs(config_version),
  language text not null default 'en' check (language in ('en', 'hi', 'mr')),
  status text not null default 'CREATED' check (
    status in (
      'CREATED',
      'READY',
      'IN_PROGRESS',
      'SUBMITTED',
      'EXPIRED',
      'CANCELLED',
      'EVALUATED',
      'UNDER_REVIEW'
    )
  ),
  execution_mode text not null default 'PRODUCTION' check (
    execution_mode in ('PRODUCTION', 'DEVELOPMENT')
  ),
  is_practice_only boolean not null default false,
  total_questions integer not null check (total_questions > 0),
  duration_seconds integer not null check (duration_seconds > 0),
  readiness_metadata jsonb not null default '{
    "readinessStatus": "PENDING",
    "backgroundPlainWhite": null,
    "singleCandidatePresent": null,
    "lightingAdequate": null,
    "faceVisible": null,
    "cameraPermitted": null,
    "microphonePermitted": null,
    "consentAccepted": false,
    "monitoringDisclosed": false,
    "integrityEventsCount": 0
  }'::jsonb check (jsonb_typeof(readiness_metadata) = 'object'),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  expires_at timestamptz,
  submitted_at timestamptz,
  updated_at timestamptz not null default now(),
  foreign key (owner_id, business_id) references public.ft_businesses(owner_id, id) on delete restrict,
  constraint ft_exam_sessions_dev_practice_chk check (
    execution_mode = 'PRODUCTION' or is_practice_only = true
  )
);

-- Prevent duplicate active sessions per (owner, business, assessment cycle)
create unique index if not exists ft_exam_sessions_one_active_idx
  on public.ft_exam_sessions (
    owner_id,
    business_id,
    coalesce(assessment_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  where status in ('CREATED', 'READY', 'IN_PROGRESS');

create index if not exists ft_exam_sessions_owner_biz_idx
  on public.ft_exam_sessions (owner_id, business_id, created_at desc);

-- 2. Assigned Session Questions (persists exact question version, order, and shuffled option order)
create table if not exists public.ft_exam_session_questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.ft_exam_sessions(id) on delete cascade,
  owner_id uuid not null,
  order_index integer not null check (order_index >= 1),
  question_id uuid not null references public.ft_exam_questions(id),
  question_version integer not null check (question_version >= 1),
  -- Array of { "sessionOptionId": uuid, "optionId": text, "displayOrder": int }
  option_order jsonb not null check (jsonb_typeof(option_order) = 'array'),
  created_at timestamptz not null default now(),
  constraint ft_exam_session_questions_order_uq unique (session_id, order_index),
  constraint ft_exam_session_questions_q_uq unique (session_id, question_id)
);

create index if not exists ft_exam_session_questions_session_idx
  on public.ft_exam_session_questions (session_id, order_index);

-- 3. Private Selection Diagnostics (never exposed to mobile client)
create table if not exists ft_exam_private.ft_exam_session_diagnostics (
  session_id uuid primary key references public.ft_exam_sessions(id) on delete cascade,
  owner_id uuid not null,
  business_context jsonb not null,
  selection_diagnostics jsonb not null,
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table public.ft_exam_sessions enable row level security;
alter table public.ft_exam_session_questions enable row level security;
alter table ft_exam_private.ft_exam_session_diagnostics enable row level security;

-- Least-privilege: owners can SELECT their own session metadata only;
-- NO direct INSERT/UPDATE/DELETE and NO direct SELECT on ft_exam_session_questions
-- (questions are served only via ft_start_exam_session_v1 / ft_get_exam_session_v1 when IN_PROGRESS).
revoke all on table
  public.ft_exam_sessions,
  public.ft_exam_session_questions
from public, anon, authenticated;

revoke all on table ft_exam_private.ft_exam_session_diagnostics
from public, anon, authenticated;

grant select on table public.ft_exam_sessions to authenticated;

drop policy if exists ft_exam_sessions_owner_select on public.ft_exam_sessions;
create policy ft_exam_sessions_owner_select
  on public.ft_exam_sessions
  for select
  to authenticated
  using (owner_id = auth.uid());

commit;
