-- B10.1 Split Seed Verification: 99_verify_all.sql
-- Run in Supabase SQL Editor after 00_topics_and_config.sql and all NN_questions_*.sql batches.
-- Read-only verification returning PASS / FAIL rows for totals, relationships, and security.

with checks as (
  select
    1 as sort_order,
    'active_exam_configs'::text as check_name,
    '1'::text as expected_value,
    (select count(*)::text from public.ft_exam_configs where active = true) as actual_value,
    (select count(*) = 1 from public.ft_exam_configs where active = true) as passed

  union all
  select
    2,
    'exam_topics_count',
    '13',
    (select count(*)::text from public.ft_exam_topics),
    (select count(*) = 13 from public.ft_exam_topics)

  union all
  select
    3,
    'topics_target_sum',
    '200',
    (select coalesce(sum(target_question_count), 0)::text from public.ft_exam_topics),
    (select coalesce(sum(target_question_count), 0) = 200 from public.ft_exam_topics)

  union all
  select
    4,
    'logical_questions_count',
    '200',
    (select count(*)::text from public.ft_exam_questions),
    (select count(*) = 200 from public.ft_exam_questions)

  union all
  select
    5,
    'question_translations_count',
    '600',
    (select count(*)::text from public.ft_exam_question_translations),
    (select count(*) = 600 from public.ft_exam_question_translations)

  union all
  select
    6,
    'options_count',
    '800',
    (select count(*)::text from public.ft_exam_options),
    (select count(*) = 800 from public.ft_exam_options)

  union all
  select
    7,
    'option_translations_count',
    '2400',
    (select count(*)::text from public.ft_exam_option_translations),
    (select count(*) = 2400 from public.ft_exam_option_translations)

  union all
  select
    8,
    'answer_keys_count',
    '200',
    (select count(*)::text from ft_exam_private.ft_exam_answer_keys),
    (select count(*) = 200 from ft_exam_private.ft_exam_answer_keys)

  union all
  select
    9,
    'source_references_min_200',
    '>= 200',
    (select count(*)::text from public.ft_exam_source_references),
    (select count(*) >= 200 from public.ft_exam_source_references)

  union all
  select
    10,
    'question_versions_count',
    '200',
    (select count(*)::text from public.ft_exam_question_versions),
    (select count(*) = 200 from public.ft_exam_question_versions)

  union all
  select
    11,
    'business_mappings_min_200',
    '>= 200',
    (select count(*)::text from public.ft_exam_question_businesses),
    (select count(*) >= 200 from public.ft_exam_question_businesses)

  union all
  select
    12,
    'food_mappings_min_200',
    '>= 200',
    (select count(*)::text from public.ft_exam_question_foods),
    (select count(*) >= 200 from public.ft_exam_question_foods)

  union all
  select
    13,
    'questions_missing_3_translations',
    '0',
    (
      select count(*)::text
      from public.ft_exam_questions q
      where (
        select count(*)
        from public.ft_exam_question_translations qt
        where qt.question_id = q.id
      ) <> 3
    ),
    (
      select count(*) = 0
      from public.ft_exam_questions q
      where (
        select count(*)
        from public.ft_exam_question_translations qt
        where qt.question_id = q.id
      ) <> 3
    )

  union all
  select
    14,
    'questions_missing_4_options',
    '0',
    (
      select count(*)::text
      from public.ft_exam_questions q
      where (
        select count(*)
        from public.ft_exam_options o
        where o.question_id = q.id
      ) <> 4
    ),
    (
      select count(*) = 0
      from public.ft_exam_questions q
      where (
        select count(*)
        from public.ft_exam_options o
        where o.question_id = q.id
      ) <> 4
    )

  union all
  select
    15,
    'options_missing_3_translations',
    '0',
    (
      select count(*)::text
      from public.ft_exam_options o
      where (
        select count(*)
        from public.ft_exam_option_translations ot
        where ot.option_id = o.id
      ) <> 3
    ),
    (
      select count(*) = 0
      from public.ft_exam_options o
      where (
        select count(*)
        from public.ft_exam_option_translations ot
        where ot.option_id = o.id
      ) <> 3
    )

  union all
  select
    16,
    'answer_keys_invalid_option_ref',
    '0',
    (
      select count(*)::text
      from ft_exam_private.ft_exam_answer_keys ak
      left join public.ft_exam_options o
        on o.id = ak.correct_option_id and o.question_id = ak.question_id
      where o.id is null
    ),
    (
      select count(*) = 0
      from ft_exam_private.ft_exam_answer_keys ak
      left join public.ft_exam_options o
        on o.id = ak.correct_option_id and o.question_id = ak.question_id
      where o.id is null
    )

  union all
  select
    17,
    'questions_missing_source_or_mappings',
    '0',
    (
      select count(*)::text
      from public.ft_exam_questions q
      where not exists (select 1 from public.ft_exam_source_references sr where sr.question_id = q.id)
         or not exists (select 1 from public.ft_exam_question_businesses qb where qb.question_id = q.id)
         or not exists (select 1 from public.ft_exam_question_foods qf where qf.question_id = q.id)
    ),
    (
      select count(*) = 0
      from public.ft_exam_questions q
      where not exists (select 1 from public.ft_exam_source_references sr where sr.question_id = q.id)
         or not exists (select 1 from public.ft_exam_question_businesses qb where qb.question_id = q.id)
         or not exists (select 1 from public.ft_exam_question_foods qf where qf.question_id = q.id)
    )

  union all
  select
    18,
    'rls_enabled_on_all_b101_tables',
    '11',
    (
      select count(*)::text
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where (
        (n.nspname = 'public' and c.relname in (
          'ft_exam_configs', 'ft_exam_topics', 'ft_exam_questions',
          'ft_exam_question_translations', 'ft_exam_options',
          'ft_exam_option_translations', 'ft_exam_source_references',
          'ft_exam_question_businesses', 'ft_exam_question_foods',
          'ft_exam_question_versions'
        ))
        or (n.nspname = 'ft_exam_private' and c.relname = 'ft_exam_answer_keys')
      )
      and c.relrowsecurity = true
    ),
    (
      select count(*) = 11
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where (
        (n.nspname = 'public' and c.relname in (
          'ft_exam_configs', 'ft_exam_topics', 'ft_exam_questions',
          'ft_exam_question_translations', 'ft_exam_options',
          'ft_exam_option_translations', 'ft_exam_source_references',
          'ft_exam_question_businesses', 'ft_exam_question_foods',
          'ft_exam_question_versions'
        ))
        or (n.nspname = 'ft_exam_private' and c.relname = 'ft_exam_answer_keys')
      )
      and c.relrowsecurity = true
    )

  union all
  select
    19,
    'private_answer_keys_client_privileges',
    '0',
    (
      select count(*)::text
      from information_schema.table_privileges
      where table_schema = 'ft_exam_private'
        and table_name = 'ft_exam_answer_keys'
        and grantee in ('anon', 'authenticated')
    ),
    (
      select count(*) = 0
      from information_schema.table_privileges
      where table_schema = 'ft_exam_private'
        and table_name = 'ft_exam_answer_keys'
        and grantee in ('anon', 'authenticated')
    )
)
select
  check_name,
  expected_value,
  actual_value,
  case when passed then 'PASS' else 'FAIL' end as status
from checks
order by sort_order;
