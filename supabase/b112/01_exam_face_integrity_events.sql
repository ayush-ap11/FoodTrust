-- B11.2: Extend Examination Integrity Events for On-Device Face, Background & Lighting Observations
-- Run in Supabase SQL Editor AFTER B11.1. Included in scripts/deploy-exam-db.mjs.

begin;
set local search_path = pg_catalog, public;
set local lock_timeout = '5s';

alter table public.ft_exam_integrity_events
  drop constraint if exists ft_exam_integrity_events_event_type_check;

alter table public.ft_exam_integrity_events
  add constraint ft_exam_integrity_events_event_type_check check (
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
      'MONITORING_STOPPED',
      'FACE_ABSENCE_STARTED',
      'FACE_ABSENCE_PROLONGED',
      'FACE_VISIBILITY_RESTORED',
      'MULTIPLE_FACES_DETECTED',
      'MULTIPLE_FACES_RESOLVED',
      'FACE_POSITION_WARNING',
      'BACKGROUND_GUIDANCE_SHOWN',
      'LIGHTING_GUIDANCE_SHOWN',
      'CAMERA_OBSTRUCTED',
      'DETECTION_UNAVAILABLE',
      'DETECTION_RESTORED'
    )
  );

commit;
