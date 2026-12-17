-- B03 only. After B04 client permissions will intentionally differ.
with expected(name) as (values
 ('ft_profiles'),
 ('ft_businesses'),
 ('ft_hours'),
 ('ft_categories'),
 ('ft_foods'),
 ('ft_registrations'),
 ('ft_documents'),
 ('ft_assessments'),
 ('ft_answers'),
 ('ft_evidence'),
 ('ft_reviews')
)
select e.name, case
 when c.oid is null then 'MISSING'
 when not c.relrowsecurity then 'CHECK RLS'
 when has_table_privilege('anon',c.oid,'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
   or has_table_privilege('authenticated',c.oid,'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
   then 'CHECK GRANTS'
 when exists(select 1 from pg_policy where polrelid=c.oid) then 'CHECK POLICIES'
 else 'LOCKED' end as b03_status
from expected e left join pg_class c on c.relname=e.name
 and c.relnamespace='public'::regnamespace and c.relkind='r'
order by e.name;
