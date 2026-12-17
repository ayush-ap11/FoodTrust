-- B10.4: Examination Candidate Responses Table
-- Run in Supabase SQL Editor AFTER B10.1 and B10.2 migrations.
-- Separate from hygiene questionnaire ft_answers table.

begin;
set local search_path = pg_catalog, public;
set local lock_timeout = '5s';

create table if not exists public.ft_exam_responses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.ft_exam_sessions(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete restrict,
  session_question_id uuid not null references public.ft_exam_session_questions(id) on delete cascade,
  question_id uuid not null references public.ft_exam_questions(id),
  selected_option_id text,
  marked_for_review boolean not null default false,
  revision integer not null default 1 check (revision >= 1),
  answered_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint ft_exam_responses_session_q_uq unique (session_id, session_question_id)
);

create index if not exists ft_exam_responses_session_idx
  on public.ft_exam_responses (session_id, owner_id);

alter table public.ft_exam_responses enable row level security;

-- Least privilege: candidates can SELECT only their own responses;
-- all writes go through SECURITY DEFINER RPCs (ft_save_exam_response_v1 / ft_submit_exam_session_v1).
revoke all on table public.ft_exam_responses from public, anon, authenticated;
grant select on table public.ft_exam_responses to authenticated;

drop policy if exists ft_exam_responses_owner_select on public.ft_exam_responses;
create policy ft_exam_responses_owner_select
  on public.ft_exam_responses
  for select
  to authenticated
  using (owner_id = auth.uid());

commit;
