-- B11.1: Examination Integrity Events & Monitoring Observation Storage
-- Run in Supabase SQL Editor AFTER B10.1–B10.5 migrations.
-- Does NOT store raw audio, raw video, face embeddings, clipboard, or question/answer text.

begin;
set local search_path = pg_catalog, public;
set local lock_timeout = '5s';

create table if not exists public.ft_exam_integrity_events (
  id uuid primary key default gen_random_uuid(),
  client_event_id text not null,
  exam_session_id uuid not null references public.ft_exam_sessions(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete restrict,
  event_type text not null check (
    event_type in (
      'MONITORING_CONSENT_ACCEPTED',
      'MONITORING_STARTED',
      'APP_BACKGROUNDED',
      'APP_RESUMED',
      'FOCUS_LOST',
      'FOCUS_RESTORED',
      'CAMERA_INTERRUPTED',
      'CAMERA_RESTORED',
      'MICROPHONE_INTERRUPTED',
      'MICROPHONE_RESTORED',
      'PERMISSION_REVOKED',
      'SCREEN_CAPTURE_DETECTED',
      'SCREEN_PROTECTION_ENABLED',
      'SCREEN_PROTECTION_RELEASED',
      'MONITORING_STOPPED'
    )
  ),
  event_timestamp timestamptz not null,
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  monitoring_mode text not null check (
    monitoring_mode in ('MONITORED_LIVE', 'UNMONITORED_PRACTICE', 'SIMULATED_DEV')
  ),
  event_source text not null default 'DEVICE_OBSERVED' check (
    event_source in ('DEVICE_OBSERVED', 'SIMULATED_DEV')
  ),
  is_practice_only boolean not null default false,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint ft_exam_integrity_events_session_client_uq unique (exam_session_id, client_event_id)
);

create index if not exists ft_exam_integrity_events_session_idx
  on public.ft_exam_integrity_events (exam_session_id, event_timestamp asc);

create index if not exists ft_exam_integrity_events_owner_idx
  on public.ft_exam_integrity_events (owner_id, created_at desc);

alter table public.ft_exam_integrity_events enable row level security;

drop policy if exists ft_exam_integrity_events_owner_select on public.ft_exam_integrity_events;
create policy ft_exam_integrity_events_owner_select
  on public.ft_exam_integrity_events
  for select
  to authenticated
  using (
    owner_id = auth.uid()
    and exists (
      select 1
      from public.ft_exam_sessions s
      where s.id = exam_session_id
        and s.owner_id = auth.uid()
    )
  );

-- Candidates cannot directly UPDATE or DELETE persisted integrity events.
revoke all on table public.ft_exam_integrity_events from anon, authenticated;
grant select on table public.ft_exam_integrity_events to authenticated;

-- Idempotent, ownership-verified RPC to record reported client integrity observations.
create or replace function public.ft_record_exam_integrity_events_v1(
  p_session_id uuid,
  p_events jsonb
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_session record;
  v_evt jsonb;
  v_inserted integer := 0;
  v_total_count integer := 0;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  if p_events is null or jsonb_typeof(p_events) <> 'array' then
    raise exception 'INVALID_EVENTS_PAYLOAD';
  end if;

  select id, owner_id, is_practice_only
  into v_session
  from public.ft_exam_sessions
  where id = p_session_id
    and owner_id = v_uid
  for update;

  if not found then
    raise exception 'EXAM_SESSION_NOT_FOUND';
  end if;

  for v_evt in
    select value
    from jsonb_array_elements(p_events) as t(value)
    limit 50
  loop
    insert into public.ft_exam_integrity_events (
      client_event_id,
      exam_session_id,
      owner_id,
      event_type,
      event_timestamp,
      duration_ms,
      monitoring_mode,
      event_source,
      is_practice_only,
      metadata
    )
    values (
      coalesce(nullif(v_evt->>'id', ''), gen_random_uuid()::text),
      v_session.id,
      v_uid,
      v_evt->>'eventType',
      coalesce((v_evt->>'eventTimestamp')::timestamptz, now()),
      case
        when v_evt ? 'durationMs' and (v_evt->>'durationMs') ~ '^\d+$'
        then (v_evt->>'durationMs')::integer
        else null
      end,
      coalesce(v_evt->>'monitoringMode', 'MONITORED_LIVE'),
      coalesce(v_evt->>'eventSource', 'DEVICE_OBSERVED'),
      v_session.is_practice_only,
      coalesce(v_evt->'metadata', '{}'::jsonb)
    )
    on conflict (exam_session_id, client_event_id) do nothing;

    if found then
      v_inserted := v_inserted + 1;
    end if;
  end loop;

  select count(*)
  into v_total_count
  from public.ft_exam_integrity_events
  where exam_session_id = v_session.id;

  update public.ft_exam_sessions
  set readiness_metadata = jsonb_set(
        coalesce(readiness_metadata, '{}'::jsonb),
        '{integrityEventsCount}',
        to_jsonb(v_total_count),
        true
      ),
      updated_at = now()
  where id = v_session.id;

  return v_inserted;
end;
$$;

revoke all on function public.ft_record_exam_integrity_events_v1(uuid, jsonb) from public, anon;
grant execute on function public.ft_record_exam_integrity_events_v1(uuid, jsonb) to authenticated;

commit;
