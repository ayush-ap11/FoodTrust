# Supabase SQL Deployment Order (B10.1 – B10.4)

Run these scripts manually in the **Supabase SQL Editor** in exact order after B03–B09 migrations are applied:

1. `supabase/b101/01_exam_question_bank.sql` — Creates `ft_exam_private` schema, `ft_exam_configs`, `ft_exam_topics`, `ft_exam_questions`, translations, options, `ft_exam_private.ft_exam_answer_keys`, sources, and applicability tables.
2. `supabase/b101/02_seed_question_bank.sql` — Idempotently seeds 13 topics, 200 MCQs, 600 translations, 800 options, 2,400 option translations, and 200 private answer keys (all `REVIEW_PENDING`).
3. `supabase/b101/03_verify_question_bank.sql` — Verifies B10.1 counts and zero client answer-key access.
4. `supabase/b102/01_exam_sessions.sql` — Creates `ft_exam_sessions`, `ft_exam_session_questions`, `ft_exam_private.ft_exam_session_diagnostics`, and `allow_dev_simulation` (default `false`).
5. `supabase/b102/02_exam_selection_engine.sql` — Creates `ft_check_exam_eligibility_v1`, `ft_prepare_exam_session_v1`, `ft_start_exam_session_v1`, `ft_get_exam_session_v1`.
6. `supabase/b102/03_verify_exam_sessions.sql` — Verifies B10.2 tables, constraints, and RPCs.
7. `supabase/b104/01_exam_responses.sql` — Creates `ft_exam_responses` with owner-only `SELECT` RLS.
8. `supabase/b104/02_exam_response_operations.sql` — Creates `ft_save_exam_response_v1`, `ft_get_exam_progress_v1`, `ft_submit_exam_session_v1`.
9. `supabase/b104/03_verify_exam_responses.sql` — Verifies B10.4 table & RPCs.
10. `supabase/b104/04_master_exam_verification.sql` — Consolidated read-only check across B10.1, B10.2, and B10.4.

> **To enable hosted DEV practice exams** in a non-production Supabase project:
> ```sql
> update public.ft_exam_configs set allow_dev_simulation = true where active = true;
> ```
> Keep `allow_dev_simulation = false` in production.
