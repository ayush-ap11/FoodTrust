-- Run after B04. Checks policy names, role and grants. This is not a live cross-user test.
select c.relname as foodtrust_table, case
 when not c.relrowsecurity then 'CHECK RLS'
 when has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 or has_any_column_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,REFERENCES') then 'CHECK ANON'
 when has_table_privilege('authenticated',c.oid,'DELETE,TRUNCATE,REFERENCES,TRIGGER') then 'CHECK GRANTS'
 when c.relname in ('ft_reviews','ft_documents','ft_evidence') then
  case when has_any_column_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,REFERENCES')
    or exists(select from pg_policy where polrelid=c.oid) then 'CHECK LOCK' else 'LOCKED' end
 when (select count(*) from pg_policy where polrelid=c.oid) = 3
 and (select count(*) from pg_policy where polrelid=c.oid and polname in ('ft_self_read','ft_self_create','ft_self_edit') and polroles=array['authenticated'::regrole::oid])=3
 and has_table_privilege('authenticated',c.oid,'SELECT')
 and has_table_privilege('authenticated',c.oid,'INSERT')
 and has_any_column_privilege('authenticated',c.oid,'UPDATE')
 and not has_column_privilege('authenticated',c.oid,'owner_id','UPDATE')
 then 'OWNER POLICIES' else 'CHECK POLICIES' end as status
from pg_class c where c.relnamespace='public'::regnamespace and c.relname in ('ft_profiles','ft_businesses','ft_hours','ft_categories','ft_foods','ft_registrations','ft_documents','ft_assessments','ft_answers','ft_evidence','ft_reviews') and c.relkind='r' order by c.relname;
