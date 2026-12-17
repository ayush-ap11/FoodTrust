-- Run after B06 RPC migration. Verifies function presence and least-privilege grants.
select
  p.proname as function_name,
  p.prosecdef as is_security_definer,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
  case
    when p.prosecdef
      and not has_function_privilege('anon', p.oid, 'EXECUTE')
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
    then 'PASS'
    else 'CHECK'
  end as b06_status
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname = 'ft_sync_business_selections_v1';
