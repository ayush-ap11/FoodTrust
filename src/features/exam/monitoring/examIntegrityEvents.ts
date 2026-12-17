import type {
  ExamEventSource,
  ExamIntegrityEvent,
  ExamIntegrityEventType,
  ExamMonitoringMode,
} from '../../../types/exam';
import { EXAM_MONITORING_CONFIG } from './examMonitoringConfig';

const FORBIDDEN_METADATA_KEYS = new Set([
  'rawAudio',
  'rawVideo',
  'faceEmbedding',
  'faceEmbeddings',
  'clipboard',
  'clipboardContent',
  'contact',
  'contacts',
  'unrelatedAppName',
  'appName',
  'latitude',
  'longitude',
  'questionText',
  'correctOptionId',
  'correctAnswer',
]);

export function sanitizeIntegrityMetadata(
  input?: Record<string, string | number | boolean | null>
): Record<string, string | number | boolean | null> {
  if (!input) return {};
  const sanitized: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(input)) {
    if (FORBIDDEN_METADATA_KEYS.has(key)) continue;
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      sanitized[key] = typeof value === 'string' ? value.slice(0, 120) : value;
    }
  }
  return sanitized;
}

export function buildIntegrityEvent(params: {
  id?: string;
  examSessionId: string;
  ownerId: string;
  eventType: ExamIntegrityEventType;
  eventTimestamp?: string;
  durationMs?: number | null;
  monitoringMode: ExamMonitoringMode;
  eventSource?: ExamEventSource;
  metadata?: Record<string, string | number | boolean | null>;
}): ExamIntegrityEvent {
  const nowIso = params.eventTimestamp ?? new Date().toISOString();
  const id =
    params.id ??
    `evt_${params.examSessionId}_${params.eventType}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 8)}`;

  return {
    id,
    examSessionId: params.examSessionId,
    ownerId: params.ownerId,
    eventType: params.eventType,
    eventTimestamp: nowIso,
    durationMs: typeof params.durationMs === 'number' ? Math.max(0, Math.round(params.durationMs)) : null,
    monitoringMode: params.monitoringMode,
    eventSource: params.eventSource ?? 'DEVICE_OBSERVED',
    metadata: sanitizeIntegrityMetadata(params.metadata),
    createdAt: nowIso,
    syncStatus: 'pending',
  };
}

/**
 * Appends an integrity event while:
 * 1. Preventing duplicate IDs.
 * 2. Deduplicating identical lifecycle events within lifecycleDebounceMs.
 * 3. Capping total stored events per session to prevent unbounded growth.
 */
export function appendIntegrityEventWithDedup(
  existing: ExamIntegrityEvent[],
  next: ExamIntegrityEvent,
  debounceMs = EXAM_MONITORING_CONFIG.lifecycleDebounceMs
): ExamIntegrityEvent[] {
  if (existing.some((e) => e.id === next.id)) {
    return existing;
  }

  const nextMs = Date.parse(next.eventTimestamp);
  const lastSameType = [...existing]
    .reverse()
    .find((e) => e.eventType === next.eventType && e.eventSource === next.eventSource);

  if (lastSameType) {
    const lastMs = Date.parse(lastSameType.eventTimestamp);
    if (Number.isFinite(nextMs) && Number.isFinite(lastMs) && Math.abs(nextMs - lastMs) < debounceMs) {
      return existing;
    }
  }

  const updated = [...existing, next];
  if (updated.length > EXAM_MONITORING_CONFIG.maxLocalEventsPerSession) {
    return updated.slice(updated.length - EXAM_MONITORING_CONFIG.maxLocalEventsPerSession);
  }
  return updated;
}

export function computeInterruptionDurationMs(
  startedAtMs: number | null,
  endedAtMs: number
): number | null {
  if (startedAtMs === null || !Number.isFinite(startedAtMs) || !Number.isFinite(endedAtMs)) {
    return null;
  }
  return Math.max(0, Math.round(endedAtMs - startedAtMs));
}
