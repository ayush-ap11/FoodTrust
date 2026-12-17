-- B06 DEV ONLY: Minimal transactional RPC for replacing ft_categories and ft_foods
-- without granting broad DELETE privileges on client tables.
-- Run once in the DEV project's SQL Editor after B03 and B04 are applied.
begin;
set local search_path = pg_catalog,public;
set local lock_timeout = '5s';

create or replace function public.ft_sync_business_selections_v1(
  p_business_id uuid,
  p_categories jsonb,
  p_foods jsonb
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.ft_businesses b
    where b.id = p_business_id
      and b.owner_id = v_owner
  ) then
    raise exception 'Business not found or access denied';
  end if;

  if p_categories is null or jsonb_typeof(p_categories) <> 'array' then
    raise exception 'p_categories must be a JSON array';
  end if;

  if p_foods is null or jsonb_typeof(p_foods) <> 'array' then
    raise exception 'p_foods must be a JSON array';
  end if;

  -- Remove stale categories not in incoming list
  delete from public.ft_categories c
  where c.owner_id = v_owner
    and c.business_id = p_business_id
    and not exists (
      select 1
      from jsonb_to_recordset(p_categories) as x(category_id text, is_primary boolean, custom_label text)
      where x.category_id = c.category_id
    );

  -- Clear primary flag first to avoid ft_one_primary partial unique index conflict when primary changes
  update public.ft_categories
  set is_primary = false
  where owner_id = v_owner
    and business_id = p_business_id
    and is_primary = true;

  -- Upsert incoming categories
  insert into public.ft_categories (owner_id, business_id, category_id, is_primary, custom_label)
  select
    v_owner,
    p_business_id,
    x.category_id,
    coalesce(x.is_primary, false),
    x.custom_label
  from jsonb_to_recordset(p_categories) as x(category_id text, is_primary boolean, custom_label text)
  where x.category_id is not null and btrim(x.category_id) <> ''
  on conflict (owner_id, business_id, category_id)
  do update set
    is_primary = excluded.is_primary,
    custom_label = excluded.custom_label;

  -- Remove stale foods not in incoming list
  delete from public.ft_foods f
  where f.owner_id = v_owner
    and f.business_id = p_business_id
    and not exists (
      select 1
      from jsonb_to_recordset(p_foods) as x(food_id text, custom_label text)
      where x.food_id = f.food_id
        and coalesce(x.custom_label, '') = f.custom_label
    );

  -- Insert incoming foods (idempotent)
  insert into public.ft_foods (owner_id, business_id, food_id, custom_label)
  select
    v_owner,
    p_business_id,
    x.food_id,
    coalesce(x.custom_label, '')
  from jsonb_to_recordset(p_foods) as x(food_id text, custom_label text)
  where x.food_id is not null and btrim(x.food_id) <> ''
  on conflict (owner_id, business_id, food_id, custom_label)
  do nothing;
end;
$$;

revoke all on function public.ft_sync_business_selections_v1(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.ft_sync_business_selections_v1(uuid, jsonb, jsonb) to authenticated;

commit;
