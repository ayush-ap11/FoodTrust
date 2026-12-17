-- B10.1 Verification Script (Read-Only)
-- Run in Supabase SQL Editor after 01_exam_question_bank.sql and 02_seed_question_bank.sql.

-- 1. Verify expected counts
select
  'question_count' as check_name,
  count(*) as observed_value,
  case when count(*) = 200 then 'PASS' else 'FAIL' end as status
from public.ft_exam_questions
where active = true;

select
  'translation_count' as check_name,
  count(*) as observed_value,
  case when count(*) = 600 then 'PASS' else 'FAIL' end as status
from public.ft_exam_question_translations;

select
  'option_count' as check_name,
  count(*) as observed_value,
  case when count(*) = 800 then 'PASS' else 'FAIL' end as status
from public.ft_exam_options;

select
  'option_translation_count' as check_name,
  count(*) as observed_value,
  case when count(*) = 2400 then 'PASS' else 'FAIL' end as status
from public.ft_exam_option_translations;

select
  'answer_key_count' as check_name,
  count(*) as observed_value,
  case when count(*) = 200 then 'PASS' else 'FAIL' end as status
from ft_exam_private.ft_exam_answer_keys;

-- 2. Verify zero accidentally approved AI-generated questions
select
  'no_unreviewed_approved' as check_name,
  count(*) as observed_value,
  case when count(*) = 0 then 'PASS' else 'FAIL' end as status
from public.ft_exam_questions
where review_status = 'APPROVED' and human_language_review_pending = true;

-- 3. Verify topic distribution
select
  t.id as topic_id,
  t.target_question_count as expected_count,
  count(q.id) as actual_count,
  case when count(q.id) = t.target_question_count then 'PASS' else 'FAIL' end as status
from public.ft_exam_topics t
left join public.ft_exam_questions q on q.topic_id = t.id and q.active = true
group by t.id, t.target_question_count
order by t.id;

-- 4. Verify RLS is enabled on all exam tables
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  case when c.relrowsecurity then 'PASS' else 'FAIL' end as status
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r'
  and (
    (n.nspname = 'public' and c.relname like 'ft_exam_%')
    or (n.nspname = 'ft_exam_private' and c.relname = 'ft_exam_answer_keys')
  )
order by n.nspname, c.relname;

-- 5. Verify anon & authenticated have ZERO SELECT privileges on answer keys and bulk questions
select
  grantee,
  table_schema,
  table_name,
  privilege_type,
  'FAIL' as status
from information_schema.table_privileges
where grantee in ('anon', 'authenticated', 'PUBLIC')
  and (
    (table_schema = 'ft_exam_private')
    or (
      table_schema = 'public'
      and table_name in (
        'ft_exam_questions',
        'ft_exam_question_translations',
        'ft_exam_options',
        'ft_exam_option_translations',
        'ft_exam_source_references',
        'ft_exam_question_businesses',
        'ft_exam_question_foods',
        'ft_exam_question_versions'
      )
    )
  );
