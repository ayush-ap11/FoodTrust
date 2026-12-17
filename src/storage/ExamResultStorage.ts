import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ExamEvaluationResult } from '../types/exam';

const EXAM_RESULT_PREFIX = '@foodtrust/exam_result_v1';
const REAL_RESULT_INDEX_PREFIX = '@foodtrust/exam_result_idx_v1';
const DEV_RESULT_INDEX_PREFIX = '@foodtrust/exam_dev_result_idx_v1';
const ATTEMPT_COUNT_PREFIX = '@foodtrust/exam_attempts_v1';

function buildResultKey(ownerId: string, sessionId: string): string {
  return `${EXAM_RESULT_PREFIX}:${ownerId}:${sessionId}`;
}

function buildIndexKey(ownerId: string, isSyntheticDev: boolean): string {
  return `${isSyntheticDev ? DEV_RESULT_INDEX_PREFIX : REAL_RESULT_INDEX_PREFIX}:${ownerId}`;
}

export function isSyntheticSessionId(sessionId: string): boolean {
  return sessionId.startsWith('dev_preview_');
}

export async function saveExamResultLocal(result: ExamEvaluationResult): Promise<void> {
  const ownerId = result.ownerId || 'local_owner';
  const sessionId = result.examSessionId;
  const isSynthetic = isSyntheticSessionId(sessionId);

  await AsyncStorage.setItem(buildResultKey(ownerId, sessionId), JSON.stringify(result));

  const idxKey = buildIndexKey(ownerId, isSynthetic);
  const raw = await AsyncStorage.getItem(idxKey);
  const ids: string[] = raw ? JSON.parse(raw) : [];
  const next = [sessionId, ...ids.filter((id) => id !== sessionId)].slice(0, 20);
  await AsyncStorage.setItem(idxKey, JSON.stringify(next));
}

export async function loadExamResultLocal(
  ownerId: string,
  sessionId: string
): Promise<ExamEvaluationResult | null> {
  try {
    const raw = await AsyncStorage.getItem(buildResultKey(ownerId, sessionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ExamEvaluationResult;
    if (!parsed || parsed.examSessionId !== sessionId || parsed.ownerId !== ownerId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function loadLatestRealExamResult(
  ownerId: string
): Promise<ExamEvaluationResult | null> {
  try {
    const raw = await AsyncStorage.getItem(buildIndexKey(ownerId, false));
    if (!raw) return null;
    const ids = JSON.parse(raw) as string[];
    for (const id of ids) {
      if (isSyntheticSessionId(id)) continue;
      const res = await loadExamResultLocal(ownerId, id);
      if (res) return res;
    }
    return null;
  } catch {
    return null;
  }
}

export async function loadLatestDevExamResult(
  ownerId: string
): Promise<ExamEvaluationResult | null> {
  try {
    const raw = await AsyncStorage.getItem(buildIndexKey(ownerId, true));
    if (!raw) return null;
    const ids = JSON.parse(raw) as string[];
    for (const id of ids) {
      const res = await loadExamResultLocal(ownerId, id);
      if (res) return res;
    }
    return null;
  } catch {
    return null;
  }
}

export async function resetSyntheticDevExamResults(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const devKeys = keys.filter(
      (k) =>
        (k.startsWith(EXAM_RESULT_PREFIX) && k.includes('dev_preview_')) ||
        k.startsWith(DEV_RESULT_INDEX_PREFIX)
    );
    if (devKeys.length > 0) {
      await AsyncStorage.multiRemove(devKeys);
    }
  } catch {
    // Non-fatal cleanup
  }
}

export async function loadExamAttemptCount(ownerId: string): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(`${ATTEMPT_COUNT_PREFIX}:${ownerId || 'local_owner'}`);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export async function incrementExamAttemptCount(ownerId: string): Promise<number> {
  const key = `${ATTEMPT_COUNT_PREFIX}:${ownerId || 'local_owner'}`;
  const current = await loadExamAttemptCount(ownerId);
  const next = current + 1;
  try {
    await AsyncStorage.setItem(key, String(next));
  } catch {
    // Best-effort persistence
  }
  return next;
}
