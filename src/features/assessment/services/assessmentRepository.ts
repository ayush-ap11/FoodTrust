import AsyncStorage from '@react-native-async-storage/async-storage';
import { ASSESSMENT_SESSION_KEY } from '../../../storage/keys';
import type { FoodTrustProfile } from '../../../types/profile';
import { selectEssentialQuestions } from '../engine/applicabilityEngine';
import type { AssessmentSession, QuestionAnswer } from '../types/assessment';

export const ASSESSMENT_SCHEMA_VERSION = 1;
export const QUESTIONNAIRE_VERSION = 1;

export function createEmptyAssessmentSession(
  profile: FoodTrustProfile | null | undefined
): AssessmentSession {
  const pid = profile?.id ?? 'default';
  const now = new Date().toISOString();
  const applicable = selectEssentialQuestions(profile, {}).map((q) => q.id);

  return {
    schemaVersion: ASSESSMENT_SCHEMA_VERSION,
    assessmentId: `hyg_${Date.now()}`,
    profileId: pid,
    businessId: pid,
    questionnaireVersion: QUESTIONNAIRE_VERSION,
    applicableQuestionIds: applicable,
    answers: {},
    currentIndex: 0,
    completedCategories: [],
    linkedEvidenceIds: [],
    startedAt: now,
    updatedAt: now,
    completedAt: null,
    status: 'NOT_STARTED',
  };
}

export function sanitizeAssessmentSession(
  raw: unknown,
  profile: FoodTrustProfile | null | undefined
): AssessmentSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<AssessmentSession>;
  const base = createEmptyAssessmentSession(profile);

  const answers: Record<string, QuestionAnswer> =
    obj.answers && typeof obj.answers === 'object' ? obj.answers : {};
  const preserveHistorical =
    obj.status === 'COMPLETED' &&
    Array.isArray(obj.applicableQuestionIds) &&
    obj.applicableQuestionIds.length > 0;
  const applicableIds = preserveHistorical
    ? obj.applicableQuestionIds!
    : selectEssentialQuestions(profile, answers).map((q) => q.id);

  return {
    ...base,
    ...obj,
    schemaVersion: ASSESSMENT_SCHEMA_VERSION,
    questionnaireVersion: QUESTIONNAIRE_VERSION,
    answers,
    applicableQuestionIds: applicableIds,
    currentIndex:
      typeof obj.currentIndex === 'number' && obj.currentIndex >= 0
        ? Math.min(obj.currentIndex, Math.max(0, applicableIds.length - 1))
        : 0,
  };
}

export class LocalAssessmentRepository {
  public async getSession(
    profile: FoodTrustProfile | null | undefined
  ): Promise<AssessmentSession | null> {
    try {
      const raw = await AsyncStorage.getItem(ASSESSMENT_SESSION_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      const map =
        parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
      const key = profile?.id ?? 'default';
      return sanitizeAssessmentSession(map[key], profile);
    } catch {
      return null;
    }
  }

  public async saveSession(session: AssessmentSession): Promise<AssessmentSession> {
    let map: Record<string, AssessmentSession> = {};
    try {
      const raw = await AsyncStorage.getItem(ASSESSMENT_SESSION_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          map = parsed as Record<string, AssessmentSession>;
        }
      }
    } catch {
      map = {};
    }

    const updated: AssessmentSession = {
      ...session,
      schemaVersion: ASSESSMENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    map[session.profileId] = updated;
    await AsyncStorage.setItem(ASSESSMENT_SESSION_KEY, JSON.stringify(map));
    return updated;
  }

  public async deleteSession(profileId: string): Promise<void> {
    try {
      const raw = await AsyncStorage.getItem(ASSESSMENT_SESSION_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      const map = parsed as Record<string, AssessmentSession>;
      delete map[profileId];
      await AsyncStorage.setItem(ASSESSMENT_SESSION_KEY, JSON.stringify(map));
    } catch {
      // Ignore cleanup errors
    }
  }
}

export const assessmentRepository = new LocalAssessmentRepository();
