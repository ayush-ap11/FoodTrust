import AsyncStorage from '@react-native-async-storage/async-storage';
import { appendIntegrityEventWithDedup } from '../features/exam/monitoring/examIntegrityEvents';
import type { ExamIntegrityEvent } from '../types/exam';

const KEY_PREFIX = 'ft_exam_integrity_events_v1';

function buildKey(ownerKey: string, sessionId: string): string {
  const safeOwner = ownerKey.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeSession = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${KEY_PREFIX}:${safeOwner}:${safeSession}`;
}

export async function loadExamIntegrityEvents(
  ownerKey: string,
  sessionId: string
): Promise<ExamIntegrityEvent[]> {
  try {
    const raw = await AsyncStorage.getItem(buildKey(ownerKey, sessionId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ExamIntegrityEvent[]) : [];
  } catch {
    return [];
  }
}

export async function saveExamIntegrityEvents(
  ownerKey: string,
  sessionId: string,
  events: ExamIntegrityEvent[]
): Promise<void> {
  try {
    await AsyncStorage.setItem(buildKey(ownerKey, sessionId), JSON.stringify(events));
  } catch {
    // Best-effort local persistence
  }
}

export async function appendExamIntegrityEventLocal(
  ownerKey: string,
  sessionId: string,
  event: ExamIntegrityEvent
): Promise<ExamIntegrityEvent[]> {
  const existing = await loadExamIntegrityEvents(ownerKey, sessionId);
  const next = appendIntegrityEventWithDedup(existing, event);
  if (next !== existing) {
    await saveExamIntegrityEvents(ownerKey, sessionId, next);
  }
  return next;
}

export async function clearExamIntegrityEvents(
  ownerKey: string,
  sessionId: string
): Promise<void> {
  try {
    await AsyncStorage.removeItem(buildKey(ownerKey, sessionId));
  } catch {
    // ignore
  }
}

export async function resetSyntheticDevIntegrityEvents(ownerKey: string): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const safeOwner = ownerKey.replace(/[^a-zA-Z0-9_-]/g, '_');
    const prefix = `${KEY_PREFIX}:${safeOwner}:dev_`;
    const matching = keys.filter((k) => k.startsWith(prefix));
    if (matching.length > 0) {
      await AsyncStorage.multiRemove(matching);
    }
  } catch {
    // ignore
  }
}
