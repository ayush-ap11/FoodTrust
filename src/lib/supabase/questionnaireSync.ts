import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import { isDevQuestionnaireSyncEnabled } from '../../config/environment';
import { QUESTION_BANK } from '../../features/assessment/data/questionBank';
import type {
  AssessmentSession,
  QuestionDefinition,
} from '../../features/assessment/types/assessment';
import { QUESTIONNAIRE_SYNC_STATE_KEY } from '../../storage/keys';
import type { PhotoEvidence } from '../../types/premises';
import { resolveOrCreateCloudAssessment } from './assessmentCloudRepository';
import { getSupabaseClient } from './client';
import {
  computeProfileSyncBackoffMs,
  getCloudProfileIds,
  type ProfileSyncStorageAdapter,
} from './profileSyncQueue';
import { classifySyncError, ProfileSyncError } from './profileSyncRepository';
import { isCanonicalLowercaseUuid } from './storage';

export type QuestionnaireSyncStatus =
  | 'pending'
  | 'waiting_for_profile'
  | 'waiting_for_assessment'
  | 'syncing'
  | 'synced'
  | 'failed';

export const MAX_QUESTIONNAIRE_SYNC_ATTEMPTS = 5;
export const QUESTIONNAIRE_DEBOUNCE_MS = 1_200;

export interface FtAssessmentSyncPayload {
  questionnaire_version: string;
  state: 'not_started' | 'in_progress' | 'completed';
  current_question: string | null;
  applicable_ids: string[];
  completed_categories: string[];
  linked_evidence_ids: string[];
  completed_at: string | null;
}

export interface FtAnswerSyncPayload {
  question_id: string;
  answer: {
    selectedOptionIds: string[];
    otherText?: string;
  };
  question_version: number;
  answered_at: string;
  active: boolean;
}

export interface QuestionnaireSyncJob {
  ownerId: string;
  localProfileId: string;
  localAssessmentId: string;
  questionnaireVersion: number;
  sessionRevisionTs: string;
  sessionSnapshot: AssessmentSession;
  status: QuestionnaireSyncStatus;
  attempts: number;
  nextRetryAt: number | null;
  lastErrorCode: string | null;
  cloudAssessmentId: string | null;
  updatedAt: string;
}

export type AllQuestionnaireSyncState = Record<
  string,
  Record<string, QuestionnaireSyncJob>
>;

export interface QuestionnaireSyncDependencies {
  client?: SupabaseClient | null;
  isEnabled?: () => boolean;
  storage?: ProfileSyncStorageAdapter;
  profileSyncStorage?: ProfileSyncStorageAdapter;
  assessmentStorage?: ProfileSyncStorageAdapter;
  now?: () => number;
  questionBank?: QuestionDefinition[];
}

export interface QuestionnaireSyncProcessResult {
  synced: number;
  failed: number;
  skippedReason?: 'disabled' | 'unconfigured' | 'no_session';
}

const defaultStorage: ProfileSyncStorageAdapter = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
};

function logDevSanitized(message: string): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log(message);
  }
}

async function readAllQState(
  storage: ProfileSyncStorageAdapter
): Promise<AllQuestionnaireSyncState> {
  try {
    const raw = await storage.getItem(QUESTIONNAIRE_SYNC_STATE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as AllQuestionnaireSyncState)
      : {};
  } catch {
    return {};
  }
}

async function writeAllQState(
  storage: ProfileSyncStorageAdapter,
  state: AllQuestionnaireSyncState
): Promise<void> {
  await storage.setItem(QUESTIONNAIRE_SYNC_STATE_KEY, JSON.stringify(state));
}

export function mapSessionToFtAssessmentPayload(
  session: AssessmentSession
): FtAssessmentSyncPayload {
  const mappedState: 'not_started' | 'in_progress' | 'completed' =
    session.status === 'COMPLETED'
      ? 'completed'
      : session.status === 'NOT_STARTED'
        ? 'not_started'
        : 'in_progress';

  const currentQuestion =
    session.applicableQuestionIds[session.currentIndex] ??
    session.applicableQuestionIds[0] ??
    null;

  return {
    questionnaire_version: String(session.questionnaireVersion),
    state: mappedState,
    current_question: currentQuestion,
    applicable_ids: [...session.applicableQuestionIds],
    completed_categories: [...session.completedCategories],
    linked_evidence_ids: [...session.linkedEvidenceIds],
    completed_at: mappedState === 'completed' ? session.completedAt : null,
  };
}

export function mapAnswersToFtAnswers(
  session: AssessmentSession,
  bank: QuestionDefinition[] = QUESTION_BANK
): FtAnswerSyncPayload[] {
  const applicableSet = new Set(session.applicableQuestionIds);
  const byId = new Map(bank.map((q) => [q.id, q]));

  return Object.values(session.answers).map((ans) => {
    const def = byId.get(ans.questionId);
    return {
      question_id: ans.questionId,
      answer: {
        selectedOptionIds: [...ans.selectedOptionIds],
        ...(ans.otherText ? { otherText: ans.otherText } : {}),
      },
      question_version: def?.contentVersion ?? 1,
      answered_at: ans.updatedAt,
      active: applicableSet.has(ans.questionId),
    };
  });
}

/**
 * Links current, non-superseded local photo evidence IDs relevant to applicable questions.
 */
export function collectLinkedEvidenceIds(
  applicableQuestions: QuestionDefinition[],
  photos: PhotoEvidence[]
): string[] {
  if (applicableQuestions.length === 0 || photos.length === 0) return [];
  const neededCategories = new Set<string>();
  for (const q of applicableQuestions) {
    for (const cat of q.relatedPhotoCategories) {
      neededCategories.add(cat);
    }
  }
  const ids = new Set<string>();
  for (const p of photos) {
    if (neededCategories.has(p.category)) {
      ids.add(p.id);
    }
  }
  return Array.from(ids);
}

function isMissingRpcError(error: unknown): boolean {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const msg =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message).toLowerCase()
      : '';
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

async function resolveCloudBusinessId(
  client: SupabaseClient,
  ownerId: string,
  localProfileId: string,
  profileSyncStorage?: ProfileSyncStorageAdapter
): Promise<string | null> {
  const cached = await getCloudProfileIds(ownerId, localProfileId, {
    storage: profileSyncStorage,
  });
  if (cached?.cloudBusinessId && isCanonicalLowercaseUuid(cached.cloudBusinessId)) {
    return cached.cloudBusinessId;
  }

  const res = await client
    .from('ft_businesses')
    .select('id')
    .eq('owner_id', ownerId)
    .eq('local_id', localProfileId)
    .maybeSingle();

  if (!res.error && res.data && typeof res.data.id === 'string') {
    return res.data.id;
  }
  return null;
}

async function syncQuestionnaireFallbackWithoutRpc(
  client: SupabaseClient,
  ownerId: string,
  cloudBusinessId: string,
  cloudAssessmentId: string,
  assessmentPayload: FtAssessmentSyncPayload,
  answersPayload: FtAnswerSyncPayload[]
): Promise<void> {
  const updateAssess = await client
    .from('ft_assessments')
    .update(assessmentPayload)
    .eq('id', cloudAssessmentId)
    .eq('owner_id', ownerId);

  if (updateAssess.error) {
    throw new ProfileSyncError(
      classifySyncError(updateAssess.error),
      'Failed to update cloud assessment.'
    );
  }

  const existingRes = await client
    .from('ft_answers')
    .select('id, question_id, active')
    .eq('owner_id', ownerId)
    .eq('business_id', cloudBusinessId)
    .eq('assessment_id', cloudAssessmentId);

  if (existingRes.error) {
    throw new ProfileSyncError(
      classifySyncError(existingRes.error),
      'Failed to query cloud answers.'
    );
  }

  const existingByQ = new Map<string, string>();
  const applicableSet = new Set(assessmentPayload.applicable_ids);

  for (const row of existingRes.data ?? []) {
    if (typeof row.question_id === 'string' && typeof row.id === 'string') {
      existingByQ.set(row.question_id, row.id);
      if (row.active && !applicableSet.has(row.question_id)) {
        const deact = await client
          .from('ft_answers')
          .update({ active: false })
          .eq('id', row.id)
          .eq('owner_id', ownerId);
        if (deact.error) {
          throw new ProfileSyncError(
            classifySyncError(deact.error),
            'Failed to deactivate stale answer.'
          );
        }
      }
    }
  }

  for (const ans of answersPayload) {
    const existingId = existingByQ.get(ans.question_id);
    if (existingId) {
      const upd = await client
        .from('ft_answers')
        .update({
          answer: ans.answer,
          question_version: ans.question_version,
          answered_at: ans.answered_at,
          active: ans.active,
        })
        .eq('id', existingId)
        .eq('owner_id', ownerId);
      if (upd.error) {
        throw new ProfileSyncError(
          classifySyncError(upd.error),
          'Failed to update cloud answer.'
        );
      }
    } else {
      const ins = await client.from('ft_answers').insert({
        owner_id: ownerId,
        business_id: cloudBusinessId,
        assessment_id: cloudAssessmentId,
        question_id: ans.question_id,
        answer: ans.answer,
        question_version: ans.question_version,
        answered_at: ans.answered_at,
        active: ans.active,
      });
      if (ins.error) {
        throw new ProfileSyncError(
          classifySyncError(ins.error),
          'Failed to insert cloud answer.'
        );
      }
    }
  }
}

export async function syncQuestionnaireToCloud(
  client: SupabaseClient,
  ownerId: string,
  cloudBusinessId: string,
  session: AssessmentSession,
  deps: Pick<
    QuestionnaireSyncDependencies,
    'assessmentStorage' | 'now' | 'questionBank'
  > = {}
): Promise<string> {
  const assessPayload = mapSessionToFtAssessmentPayload(session);
  const answersPayload = mapAnswersToFtAnswers(session, deps.questionBank);

  const cloudAssessmentId = await resolveOrCreateCloudAssessment(
    client,
    ownerId,
    cloudBusinessId,
    session.assessmentId,
    {
      questionnaireVersion: assessPayload.questionnaire_version,
      state: assessPayload.state,
      startedAt: session.startedAt,
    },
    { storage: deps.assessmentStorage, now: deps.now }
  );

  const rpcRes = await client.rpc('ft_sync_questionnaire_v1', {
    p_business_id: cloudBusinessId,
    p_assessment_id: cloudAssessmentId,
    p_questionnaire_version: assessPayload.questionnaire_version,
    p_state: assessPayload.state,
    p_current_question: assessPayload.current_question,
    p_applicable_ids: assessPayload.applicable_ids,
    p_completed_categories: assessPayload.completed_categories,
    p_linked_evidence_ids: assessPayload.linked_evidence_ids,
    p_completed_at: assessPayload.completed_at,
    p_answers: answersPayload,
  });

  if (!rpcRes.error) {
    return cloudAssessmentId;
  }

  if (isMissingRpcError(rpcRes.error)) {
    await syncQuestionnaireFallbackWithoutRpc(
      client,
      ownerId,
      cloudBusinessId,
      cloudAssessmentId,
      assessPayload,
      answersPayload
    );
    return cloudAssessmentId;
  }

  throw new ProfileSyncError(
    classifySyncError(rpcRes.error),
    'Failed to synchronize questionnaire session.'
  );
}

const inFlightQByOwner = new Map<string, Promise<QuestionnaireSyncProcessResult>>();
const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();

export async function enqueueQuestionnaireSync(
  ownerId: string,
  session: AssessmentSession,
  deps: Pick<QuestionnaireSyncDependencies, 'storage' | 'now'> = {}
): Promise<QuestionnaireSyncJob> {
  const storage = deps.storage ?? defaultStorage;
  const nowMs = deps.now ? deps.now() : Date.now();
  const all = await readAllQState(storage);
  if (!all[ownerId]) all[ownerId] = {};
  const existing = all[ownerId][session.assessmentId];

  const job: QuestionnaireSyncJob = {
    ownerId,
    localProfileId: session.profileId,
    localAssessmentId: session.assessmentId,
    questionnaireVersion: session.questionnaireVersion,
    sessionRevisionTs: session.updatedAt,
    sessionSnapshot: JSON.parse(JSON.stringify(session)) as AssessmentSession,
    status: 'pending',
    attempts: 0,
    nextRetryAt: null,
    lastErrorCode: null,
    cloudAssessmentId: existing?.cloudAssessmentId ?? null,
    updatedAt: new Date(nowMs).toISOString(),
  };

  all[ownerId][session.assessmentId] = job;
  await writeAllQState(storage, all);
  logDevSanitized('[Supabase][B09] Questionnaire sync queued.');
  return job;
}

export async function getOwnerQuestionnaireSyncState(
  ownerId: string,
  deps: Pick<QuestionnaireSyncDependencies, 'storage'> = {}
): Promise<Record<string, QuestionnaireSyncJob>> {
  const storage = deps.storage ?? defaultStorage;
  const all = await readAllQState(storage);
  return all[ownerId] ?? {};
}

async function runQProcessForOwner(
  ownerId: string,
  client: SupabaseClient,
  deps: QuestionnaireSyncDependencies
): Promise<QuestionnaireSyncProcessResult> {
  const storage = deps.storage ?? defaultStorage;
  const nowFn = deps.now ?? Date.now;

  let synced = 0;
  let failed = 0;

  // Recover any jobs left in 'syncing' after app restart
  const initAll = await readAllQState(storage);
  const initOwner = initAll[ownerId] ?? {};
  let recovered = false;
  for (const job of Object.values(initOwner)) {
    if (job.status === 'syncing') {
      job.status = 'pending';
      recovered = true;
    }
  }
  if (recovered) {
    await writeAllQState(storage, initAll);
  }

  while (true) {
    const all = await readAllQState(storage);
    const ownerJobs = all[ownerId] ?? {};
    const nowMs = nowFn();

    const candidate = Object.values(ownerJobs).find(
      (job) =>
        (job.status === 'pending' ||
          job.status === 'waiting_for_profile' ||
          job.status === 'waiting_for_assessment' ||
          (job.status === 'failed' && job.attempts < MAX_QUESTIONNAIRE_SYNC_ATTEMPTS)) &&
        (job.nextRetryAt === null || job.nextRetryAt <= nowMs)
    );

    if (!candidate) break;

    const cloudBusinessId = await resolveCloudBusinessId(
      client,
      ownerId,
      candidate.localProfileId,
      deps.profileSyncStorage
    );

    if (!cloudBusinessId) {
      candidate.status = 'waiting_for_profile';
      candidate.updatedAt = new Date(nowFn()).toISOString();
      await writeAllQState(storage, all);
      break;
    }

    const startedRevisionTs = candidate.sessionRevisionTs;
    const snapshot = candidate.sessionSnapshot;
    candidate.status = 'syncing';
    candidate.updatedAt = new Date(nowFn()).toISOString();
    await writeAllQState(storage, all);

    try {
      const cloudAssessmentId = await syncQuestionnaireToCloud(
        client,
        ownerId,
        cloudBusinessId,
        snapshot,
        deps
      );

      const postAll = await readAllQState(storage);
      const latestJob = postAll[ownerId]?.[candidate.localAssessmentId];
      if (latestJob) {
        latestJob.cloudAssessmentId = cloudAssessmentId;
        if (latestJob.sessionRevisionTs !== startedRevisionTs) {
          latestJob.status = 'pending';
          latestJob.attempts = 0;
          latestJob.nextRetryAt = null;
          latestJob.lastErrorCode = null;
        } else {
          latestJob.status = 'synced';
          latestJob.attempts = 0;
          latestJob.nextRetryAt = null;
          latestJob.lastErrorCode = null;
          synced += 1;
          logDevSanitized('[Supabase][B09] Questionnaire sync succeeded.');
        }
        latestJob.updatedAt = new Date(nowFn()).toISOString();
        await writeAllQState(storage, postAll);
      }
    } catch (err) {
      const errCode = classifySyncError(err);
      const failNow = nowFn();
      const postAll = await readAllQState(storage);
      const latestJob = postAll[ownerId]?.[candidate.localAssessmentId];
      if (latestJob) {
        if (latestJob.sessionRevisionTs !== startedRevisionTs) {
          latestJob.status = 'pending';
          latestJob.attempts = 0;
          latestJob.nextRetryAt = null;
          latestJob.lastErrorCode = null;
        } else {
          const nextAttempts = latestJob.attempts + 1;
          latestJob.attempts = nextAttempts;
          latestJob.status = 'failed';
          latestJob.lastErrorCode = errCode;
          latestJob.nextRetryAt =
            nextAttempts < MAX_QUESTIONNAIRE_SYNC_ATTEMPTS
              ? failNow + computeProfileSyncBackoffMs(nextAttempts - 1)
              : null;
        }
        latestJob.updatedAt = new Date(failNow).toISOString();
        await writeAllQState(storage, postAll);
      }
      failed += 1;
      logDevSanitized(`[Supabase][B09] Questionnaire sync failed: ${errCode}`);
      break;
    }
  }

  return { synced, failed };
}

export async function processPendingQuestionnaireSync(
  deps: QuestionnaireSyncDependencies = {}
): Promise<QuestionnaireSyncProcessResult> {
  const enabled = deps.isEnabled
    ? deps.isEnabled()
    : isDevQuestionnaireSyncEnabled();
  if (!enabled) {
    return { synced: 0, failed: 0, skippedReason: 'disabled' };
  }

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return { synced: 0, failed: 0, skippedReason: 'unconfigured' };
  }

  let ownerId: string | null = null;
  try {
    const { data, error } = await client.auth.getSession();
    if (!error && data.session?.user?.id) {
      ownerId = data.session.user.id;
    }
  } catch {
    ownerId = null;
  }

  if (!ownerId) {
    return { synced: 0, failed: 0, skippedReason: 'no_session' };
  }

  const existing = inFlightQByOwner.get(ownerId);
  if (existing) return existing;

  const promise = runQProcessForOwner(ownerId, client, deps).finally(() => {
    inFlightQByOwner.delete(ownerId);
  });
  inFlightQByOwner.set(ownerId, promise);
  return promise;
}

export async function enqueueAndFlushQuestionnaireSync(
  session: AssessmentSession,
  options: { immediate?: boolean } = {},
  deps: QuestionnaireSyncDependencies = {}
): Promise<QuestionnaireSyncProcessResult> {
  const enabled = deps.isEnabled
    ? deps.isEnabled()
    : isDevQuestionnaireSyncEnabled();
  if (!enabled) {
    return { synced: 0, failed: 0, skippedReason: 'disabled' };
  }

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return { synced: 0, failed: 0, skippedReason: 'unconfigured' };
  }

  let ownerId: string | null = null;
  try {
    const { data } = await client.auth.getSession();
    ownerId = data.session?.user?.id ?? null;
  } catch {
    ownerId = null;
  }
  if (!ownerId) {
    return { synced: 0, failed: 0, skippedReason: 'no_session' };
  }

  await enqueueQuestionnaireSync(ownerId, session, deps);

  if (options.immediate) {
    const existingTimer = debounceTimers.get(ownerId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      debounceTimers.delete(ownerId);
    }
    return processPendingQuestionnaireSync({ ...deps, client });
  }

  const prevTimer = debounceTimers.get(ownerId);
  if (prevTimer) clearTimeout(prevTimer);
  const timer = setTimeout(() => {
    debounceTimers.delete(ownerId);
    void processPendingQuestionnaireSync({ ...deps, client }).catch(() => {});
  }, QUESTIONNAIRE_DEBOUNCE_MS);
  debounceTimers.set(ownerId, timer);

  return { synced: 0, failed: 0 };
}

let qAppStateSub: ReturnType<typeof AppState.addEventListener> | null = null;

export function registerQuestionnaireSyncAppStateListener(): () => void {
  if (qAppStateSub || Platform.OS === 'web') {
    return cleanupQuestionnaireSyncAppStateListener;
  }
  qAppStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (isDevQuestionnaireSyncEnabled() && (state === 'active' || state === 'background')) {
      void processPendingQuestionnaireSync().catch(() => {});
    }
  });
  return cleanupQuestionnaireSyncAppStateListener;
}

export function cleanupQuestionnaireSyncAppStateListener(): void {
  if (qAppStateSub) {
    qAppStateSub.remove();
    qAppStateSub = null;
  }
}

export function resetQuestionnaireSyncForTests(): void {
  cleanupQuestionnaireSyncAppStateListener();
  for (const t of debounceTimers.values()) clearTimeout(t);
  debounceTimers.clear();
  inFlightQByOwner.clear();
}
