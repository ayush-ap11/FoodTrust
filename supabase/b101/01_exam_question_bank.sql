-- B10.1: Secure FoodTrust Multilingual Food Safety Examination Question Bank
-- Run in Supabase SQL Editor AFTER B03–B09 migrations.
-- CRITICAL SECURITY:
--   1. Answer keys & explanations live in private schema ft_exam_private.
--   2. Direct bulk SELECT on question/option/answer tables is NOT granted to anon or authenticated.
--   3. Future exam sessions (B10.2+) will deliver only assigned sanitized questions via SECURITY DEFINER RPCs.

begin;
set local search_path = pg_catalog, public;
set local lock_timeout = '5s';

create schema if not exists ft_exam_private;
revoke all on schema ft_exam_private from public, anon, authenticated;

-- 1. Examination Configuration (client-readable non-sensitive config)
create table if not exists public.ft_exam_configs (
  config_version text primary key,
  bank_version text not null,
  questions_per_exam integer not null check (questions_per_exam > 0),
  duration_minutes integer not null check (duration_minutes > 0),
  general_question_count integer not null check (general_question_count >= 0),
  context_specific_question_count integer not null check (context_specific_question_count >= 0),
  options_per_question integer not null default 4 check (options_per_question = 4),
  correct_answers_per_question integer not null default 1 check (correct_answers_per_question = 1),
  negative_marking_enabled boolean not null default false,
  shuffle_questions boolean not null default true,
  shuffle_options boolean not null default true,
  supported_languages text[] not null default array['en','hi','mr'],
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ft_exam_configs_split_chk check (
    general_question_count + context_specific_question_count = questions_per_exam
  )
);

-- 2. Examination Topics
create table if not exists public.ft_exam_topics (
  id text primary key,
  target_question_count integer not null check (target_question_count > 0),
  title_en text not null,
  title_hi text not null,
  title_mr text not null,
  created_at timestamptz not null default now()
);

-- 3. Examination Questions (no bulk client SELECT)
create table if not exists public.ft_exam_questions (
  id uuid primary key,
  question_code text not null,
  question_version integer not null default 1 check (question_version >= 1),
  bank_version text not null,
  topic_id text not null references public.ft_exam_topics(id),
  difficulty text not null check (difficulty in ('easy', 'medium', 'advanced')),
  question_style text not null check (question_style in ('scenario', 'knowledge', 'regulatory')),
  applicability_scope text not null check (
    applicability_scope in ('GENERAL', 'BUSINESS_SPECIFIC', 'FOOD_SPECIFIC', 'PRACTICE_SPECIFIC')
  ),
  practice_tags text[] not null default '{}',
  critical_safety_topic boolean not null default false,
  review_status text not null default 'REVIEW_PENDING' check (
    review_status in ('DRAFT', 'SOURCE_VERIFIED', 'REVIEW_PENDING', 'APPROVED', 'RETIRED')
  ),
  human_language_review_pending boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ft_exam_questions_code_ver_uq unique (question_code, question_version)
);

create unique index if not exists ft_exam_questions_one_active_code_idx
  on public.ft_exam_questions (question_code)
  where active = true;

-- 4. Question Translations (EN / HI / MR)
create table if not exists public.ft_exam_question_translations (
  question_id uuid not null references public.ft_exam_questions(id) on delete cascade,
  language_code text not null check (language_code in ('en', 'hi', 'mr')),
  prompt text not null check (length(trim(prompt)) > 0),
  primary key (question_id, language_code)
);

-- 5. Question Options (4 per question, language-independent option_id)
create table if not exists public.ft_exam_options (
  id text primary key,
  question_id uuid not null references public.ft_exam_questions(id) on delete cascade,
  option_key text not null check (option_key in ('A', 'B', 'C', 'D')),
  display_order smallint not null check (display_order between 1 and 4),
  constraint ft_exam_options_q_key_uq unique (question_id, option_key),
  constraint ft_exam_options_q_id_uq unique (question_id, id)
);

-- 6. Option Translations (EN / HI / MR)
create table if not exists public.ft_exam_option_translations (
  option_id text not null references public.ft_exam_options(id) on delete cascade,
  language_code text not null check (language_code in ('en', 'hi', 'mr')),
  option_text text not null check (length(trim(option_text)) > 0),
  primary key (option_id, language_code)
);

-- 7. Private Answer Keys & Explanations (isolated in ft_exam_private)
create table if not exists ft_exam_private.ft_exam_answer_keys (
  question_id uuid primary key references public.ft_exam_questions(id) on delete cascade,
  correct_option_id text not null,
  explanation_en text not null check (length(trim(explanation_en)) > 0),
  explanation_hi text not null check (length(trim(explanation_hi)) > 0),
  explanation_mr text not null check (length(trim(explanation_mr)) > 0),
  updated_at timestamptz not null default now(),
  constraint ft_exam_answer_keys_option_fk foreign key (question_id, correct_option_id)
    references public.ft_exam_options(question_id, id)
);

-- 8. Source References
create table if not exists public.ft_exam_source_references (
  id uuid primary key,
  question_id uuid not null references public.ft_exam_questions(id) on delete cascade,
  source_organization text not null,
  document_title text not null,
  source_url text not null,
  section_or_page text not null,
  review_date date not null,
  classification text not null check (classification in ('regulatory', 'advisory')),
  verification_status text not null check (
    verification_status in ('VERIFIED', 'AWAITING_SOURCE_VERIFICATION')
  )
);

-- 9. Applicability Mappings (Business Categories & Food Types)
create table if not exists public.ft_exam_question_businesses (
  question_id uuid not null references public.ft_exam_questions(id) on delete cascade,
  business_category_id text not null,
  primary key (question_id, business_category_id)
);

create table if not exists public.ft_exam_question_foods (
  question_id uuid not null references public.ft_exam_questions(id) on delete cascade,
  food_type_id text not null,
  primary key (question_id, food_type_id)
);

-- 10. Question Version History
create table if not exists public.ft_exam_question_versions (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.ft_exam_questions(id) on delete cascade,
  question_version integer not null,
  snapshot_json jsonb not null,
  changed_by text not null default 'system_seed',
  created_at timestamptz not null default now(),
  constraint ft_exam_question_versions_uq unique (question_id, question_version)
);

-- Enable RLS on every table
alter table public.ft_exam_configs enable row level security;
alter table public.ft_exam_topics enable row level security;
alter table public.ft_exam_questions enable row level security;
alter table public.ft_exam_question_translations enable row level security;
alter table public.ft_exam_options enable row level security;
alter table public.ft_exam_option_translations enable row level security;
alter table ft_exam_private.ft_exam_answer_keys enable row level security;
alter table public.ft_exam_source_references enable row level security;
alter table public.ft_exam_question_businesses enable row level security;
alter table public.ft_exam_question_foods enable row level security;
alter table public.ft_exam_question_versions enable row level security;

-- Least-privilege privileges:
-- Revoke all direct access on question bank & answer key tables from anon/authenticated
revoke all on table
  public.ft_exam_questions,
  public.ft_exam_question_translations,
  public.ft_exam_options,
  public.ft_exam_option_translations,
  public.ft_exam_source_references,
  public.ft_exam_question_businesses,
  public.ft_exam_question_foods,
  public.ft_exam_question_versions
from public, anon, authenticated;

revoke all on all tables in schema ft_exam_private from public, anon, authenticated;

-- Allow authenticated/anon read-only access ONLY to active exam configuration & topic titles
revoke all on table public.ft_exam_configs, public.ft_exam_topics from public, anon, authenticated;
grant select on table public.ft_exam_configs, public.ft_exam_topics to anon, authenticated;

drop policy if exists ft_exam_configs_read_active on public.ft_exam_configs;
create policy ft_exam_configs_read_active
  on public.ft_exam_configs
  for select
  to anon, authenticated
  using (active = true);

drop policy if exists ft_exam_topics_read_all on public.ft_exam_topics;
create policy ft_exam_topics_read_all
  on public.ft_exam_topics
  for select
  to anon, authenticated
  using (true);

-- Development-only reviewer function (NOT executable by anon/authenticated)
create or replace function ft_exam_private.ft_dev_list_pending_questions()
returns table (
  question_code text,
  topic_id text,
  difficulty text,
  review_status text,
  prompt_en text,
  correct_option_id text
)
language sql
stable
security definer
set search_path = pg_catalog, public, ft_exam_private
as $$
  select
    q.question_code,
    q.topic_id,
    q.difficulty,
    q.review_status,
    qt.prompt as prompt_en,
    ak.correct_option_id
  from public.ft_exam_questions q
  join public.ft_exam_question_translations qt
    on qt.question_id = q.id and qt.language_code = 'en'
  join ft_exam_private.ft_exam_answer_keys ak
    on ak.question_id = q.id
  where q.active = true
  order by q.question_code;
$$;

revoke all on function ft_exam_private.ft_dev_list_pending_questions() from public, anon, authenticated;

commit;
