import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  ExamCandidateResponse,
  ExamNavigationMode,
  ExamSessionPayload,
} from '../types/exam';

const EXAM_DRAFT_PREFIX = '@foodtrust/exam_draft_v1';

export interface StoredExamDraft {
  ownerId: string;
  sessionId: string;
  currentIndex: number;
  navigationMode?: ExamNavigationMode;
  activeQuestionEnteredAtMs?: number | null;
  responses: Record<string, ExamCandidateResponse>;
  payload: ExamSessionPayload;
  updatedAt: string;
}

function buildKey(ownerId: string, sessionId: string): string {
  return `${EXAM_DRAFT_PREFIX}:${ownerId}:${sessionId}`;
}

export async function loadExamDraft(
  ownerId: string,
  sessionId: string
): Promise<StoredExamDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(buildKey(ownerId, sessionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredExamDraft;
    if (
      !parsed ||
      parsed.ownerId !== ownerId ||
      parsed.sessionId !== sessionId ||
      !parsed.payload
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function saveExamDraft(draft: StoredExamDraft): Promise<void> {
  await AsyncStorage.setItem(
    buildKey(draft.ownerId, draft.sessionId),
    JSON.stringify(draft)
  );
}

export async function clearExamDraft(
  ownerId: string,
  sessionId: string
): Promise<void> {
  await AsyncStorage.removeItem(buildKey(ownerId, sessionId));
}

export async function resetSyntheticDevExamDrafts(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const devKeys = keys.filter(
      (k) => k.startsWith(EXAM_DRAFT_PREFIX) && k.includes('dev_preview_')
    );
    if (devKeys.length > 0) {
      await AsyncStorage.multiRemove(devKeys);
    }
  } catch {
    // Non-fatal cleanup
  }
}
