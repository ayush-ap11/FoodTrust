import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return {
      Platform: { OS: 'android' },
      AppState: { addEventListener: () => ({ remove: () => {} }) },
    };
  }
  if (request === '@react-native-async-storage/async-storage') {
    return {
      default: {
        getItem: async () => null,
        setItem: async () => {},
        removeItem: async () => {},
      },
    };
  }
  if (request === 'expo-file-system') {
    return { File: class MockFile { exists = false; } };
  }
  if (request === 'expo-crypto') {
    return {
      CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
      randomUUID: () => '99999999-9999-4999-8999-999999999999',
    };
  }
  if (request === 'react-native-url-polyfill/auto') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const { isDevQuestionnaireSyncEnabled } = require('../../.tmp-test/config/environment.js');
const { getApplicableQuestions } = require('../../.tmp-test/features/assessment/engine/applicabilityEngine.js');
const { computeAssessmentProgress } = require('../../.tmp-test/features/assessment/services/assessmentProgressService.js');
const {
  resetAssessmentCloudCacheForTests,
  resolveOrCreateCloudAssessment,
} = require('../../.tmp-test/lib/supabase/assessmentCloudRepository.js');
const {
  collectLinkedEvidenceIds,
  enqueueAndFlushQuestionnaireSync,
  enqueueQuestionnaireSync,
  getOwnerQuestionnaireSyncState,
  mapAnswersToFtAnswers,
  mapSessionToFtAssessmentPayload,
  processPendingQuestionnaireSync,
  resetQuestionnaireSyncForTests,
} = require('../../.tmp-test/lib/supabase/questionnaireSync.js');
const { PROFILE_SYNC_STATE_KEY } = require('../../.tmp-test/storage/keys.js');

const UID_A = 'aaaaaaaa-1111-4111-8111-111111111111';
const UID_B = 'bbbbbbbb-2222-4222-8222-222222222222';
const BIZ_A = 'cccccccc-3333-4333-8333-333333333333';
const PROF_A = 'dddddddd-4444-4444-8444-444444444444';
const ASSESS_A = 'eeeeeeee-5555-4555-8555-555555555555';

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => {
      map.set(k, v);
    },
  };
}

function makeSampleSession(overrides = {}) {
  return {
    schemaVersion: 1,
    assessmentId: 'hyg_1700000000000',
    profileId: 'ft_local_1',
    businessId: 'ft_local_1',
    questionnaireVersion: 1,
    applicableQuestionIds: ['q_1', 'q_2'],
    answers: {
      q_1: { questionId: 'q_1', selectedOptionIds: ['no'], updatedAt: '2026-12-01T10:00:00.000Z' },
      q_2: { questionId: 'q_2', selectedOptionIds: ['0'], updatedAt: '2026-12-01T10:01:00.000Z' },
      q_stale: { questionId: 'q_stale', selectedOptionIds: ['not_applicable'], otherText: 'No ice', updatedAt: '2026-12-01T09:50:00.000Z' },
    },
    currentIndex: 1,
    completedCategories: ['personal_hygiene'],
    linkedEvidenceIds: ['photo_1'],
    startedAt: '2026-12-01T09:45:00.000Z',
    updatedAt: '2026-12-01T10:01:00.000Z',
    completedAt: null,
    status: 'IN_PROGRESS',
    ...overrides,
  };
}

test('isDevQuestionnaireSyncEnabled stays disabled by default and in release builds', () => {
  assert.equal(isDevQuestionnaireSyncEnabled({ isDev: true, flagValue: 'false' }), false);
  assert.equal(isDevQuestionnaireSyncEnabled({ isDev: true, flagValue: undefined }), false);
  assert.equal(isDevQuestionnaireSyncEnabled({ isDev: false, flagValue: 'true' }), false);
  assert.equal(isDevQuestionnaireSyncEnabled({ isDev: true, flagValue: 'true' }), true);
});

test('maps assessment state, preserves false/0/not_applicable answers, and marks stale answers inactive', () => {
  const session = makeSampleSession();
  const mappedAssess = mapSessionToFtAssessmentPayload(session);
  assert.equal(mappedAssess.questionnaire_version, '1');
  assert.equal(mappedAssess.state, 'in_progress');
  assert.equal(mappedAssess.current_question, 'q_2');
  assert.deepEqual(mappedAssess.applicable_ids, ['q_1', 'q_2']);

  const bank = [
    { id: 'q_1', categoryId: 'personal_hygiene', type: 'binary', optionIds: ['yes', 'no'], required: true, applicability: { always: true }, relatedPhotoCategories: ['HANDWASHING_AREA'], riskLevel: 'low', regulatorySource: 'FSSAI_SCHEDULE_4', contentVersion: 2, reviewStatus: 'reviewed' },
    { id: 'q_2', categoryId: 'personal_hygiene', type: 'single_choice', optionIds: ['0', '1'], required: true, applicability: { always: true }, relatedPhotoCategories: [], riskLevel: 'low', regulatorySource: 'FSSAI_SCHEDULE_4', contentVersion: 1, reviewStatus: 'reviewed' },
  ];
  const answers = mapAnswersToFtAnswers(session, bank);
  const byId = new Map(answers.map((a) => [a.question_id, a]));
  assert.equal(byId.get('q_1').active, true);
  assert.equal(byId.get('q_1').question_version, 2);
  assert.deepEqual(byId.get('q_2').answer.selectedOptionIds, ['0']);
  assert.equal(byId.get('q_stale').active, false);

  // Progress counts applicable questions only and treats 'no'/'0'/'not_applicable' as answered
  const progress = computeAssessmentProgress(['q_1', 'q_2'], session.answers, bank);
  assert.equal(progress.answeredCount, 2);
  assert.equal(progress.remainingCount, 0);
  assert.equal(progress.ratio, 1);

  // Evidence linking
  const linked = collectLinkedEvidenceIds(bank, [
    { id: 'photo_1', category: 'HANDWASHING_AREA' },
    { id: 'photo_unrelated', category: 'WASTE_DISPOSAL' },
  ]);
  assert.deepEqual(linked, ['photo_1']);
});

test('shared assessment reuse works for both photos-before-questionnaire and questionnaire-before-photos', async () => {
  resetAssessmentCloudCacheForTests();
  const assessStorage = makeMemoryStorage();
  const dbAssessments = [];

  const mockClient = {
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            eq: (_col, localId) => ({
              maybeSingle: async () => ({
                data: dbAssessments.find((a) => a.local_id === localId) ?? null,
                error: null,
              }),
            }),
            neq: (_col, stateVal) => ({
              maybeSingle: async () => ({
                data: dbAssessments.find((a) => a.state !== stateVal) ?? null,
                error: null,
              }),
            }),
          }),
        }),
      }),
      insert: (payload) => {
        const row = { id: ASSESS_A, ...payload };
        dbAssessments.push(row);
        return { select: () => ({ single: async () => ({ data: { id: row.id, state: row.state }, error: null }) }) };
      },
    }),
  };

  // Photos start first with assess_1 -> creates ASSESS_A
  const photoAssessId = await resolveOrCreateCloudAssessment(
    mockClient,
    UID_A,
    BIZ_A,
    'assess_1',
    { state: 'draft' },
    { storage: assessStorage }
  );
  // Questionnaire starts later with hyg_1 -> reuses ASSESS_A!
  const qAssessId = await resolveOrCreateCloudAssessment(
    mockClient,
    UID_A,
    BIZ_A,
    'hyg_1',
    { state: 'in_progress' },
    { storage: assessStorage }
  );

  assert.equal(photoAssessId, ASSESS_A);
  assert.equal(qAssessId, ASSESS_A);
  assert.equal(dbAssessments.length, 1);
});

test('syncQuestionnaireToCloud calls atomic RPC and handles concurrent answer edits & account isolation', async () => {
  resetQuestionnaireSyncForTests();
  resetAssessmentCloudCacheForTests();

  const qStorage = makeMemoryStorage();
  const assessStorage = makeMemoryStorage();
  const profileSyncStorage = makeMemoryStorage({
    [PROFILE_SYNC_STATE_KEY]: JSON.stringify({
      [UID_A]: { cloudIds: { ft_local_1: { cloudProfileId: PROF_A, cloudBusinessId: BIZ_A } }, queue: {} },
    }),
  });

  let rpcCalls = 0;
  let lastRpcArgs = null;
  let activeUid = UID_A;
  let firstPass = true;

  const mockClient = {
    auth: {
      getSession: async () => ({
        data: { session: activeUid ? { user: { id: activeUid } } : null },
        error: null,
      }),
    },
    rpc: async (fn, args) => {
      assert.equal(fn, 'ft_sync_questionnaire_v1');
      rpcCalls += 1;
      lastRpcArgs = args;
      if (firstPass) {
        firstPass = false;
        // Simulate concurrent answer arriving while RPC is in flight
        await enqueueQuestionnaireSync(
          UID_A,
          makeSampleSession({ updatedAt: '2026-12-01T10:05:00.000Z', status: 'COMPLETED', completedAt: '2026-12-01T10:05:00.000Z' }),
          { storage: qStorage }
        );
      }
      return { data: null, error: null };
    },
    from: (table) => {
      if (table === 'ft_assessments') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({ maybeSingle: async () => ({ data: { id: ASSESS_A, state: 'draft' }, error: null }) }),
                neq: () => ({ maybeSingle: async () => ({ data: { id: ASSESS_A, state: 'draft' }, error: null }) }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  await enqueueAndFlushQuestionnaireSync(
    makeSampleSession(),
    { immediate: true },
    {
      isEnabled: () => true,
      client: mockClient,
      storage: qStorage,
      profileSyncStorage,
      assessmentStorage: assessStorage,
    }
  );

  // Concurrent edit forced a 2nd sync pass so final state is 'completed'
  assert.equal(rpcCalls, 2);
  assert.equal(lastRpcArgs.p_state, 'completed');
  const stA = await getOwnerQuestionnaireSyncState(UID_A, { storage: qStorage });
  assert.equal(stA['hyg_1700000000000'].status, 'synced');

  // Account isolation: User B cannot process User A's jobs
  activeUid = UID_B;
  const resB = await processPendingQuestionnaireSync({
    isEnabled: () => true,
    client: mockClient,
    storage: qStorage,
  });
  assert.equal(resB.synced, 0);
  assert.equal(rpcCalls, 2);
});

test('applicability engine prevents duplicate IDs and handles dynamic follow-up deactivation', () => {
  const bank = getApplicableQuestions(null, {});
  const uniqueIds = new Set(bank.map((q) => q.id));
  assert.equal(uniqueIds.size, bank.length);

  // Conditional follow-up test
  const customBank = [
    { id: 'parent', categoryId: 'food_prep_storage', type: 'binary', optionIds: ['yes', 'no'], required: true, applicability: { always: true }, relatedPhotoCategories: [], riskLevel: 'low', regulatorySource: 'FSSAI_SCHEDULE_4', contentVersion: 1, reviewStatus: 'reviewed' },
    { id: 'child', categoryId: 'food_prep_storage', type: 'binary', optionIds: ['yes', 'no'], required: true, applicability: { followUpOn: { questionId: 'parent', anyOptionIds: ['yes'] } }, relatedPhotoCategories: [], riskLevel: 'low', regulatorySource: 'FSSAI_SCHEDULE_4', contentVersion: 1, reviewStatus: 'reviewed' },
  ];
  const dummyProfile = { categories: { primaryCategory: 'restaurant', secondaryCategories: [] }, foodDetails: { foodTypes: [], practices: {}, dietaryCategory: 'veg' }, business: { serviceTypes: [], prepLocation: 'at_shop' } };
  const withYes = getApplicableQuestions(dummyProfile, { parent: { questionId: 'parent', selectedOptionIds: ['yes'], updatedAt: '' } }, customBank);
  assert.deepEqual(withYes.map((q) => q.id), ['parent', 'child']);

  const withNo = getApplicableQuestions(dummyProfile, { parent: { questionId: 'parent', selectedOptionIds: ['no'], updatedAt: '' } }, customBank);
  assert.deepEqual(withNo.map((q) => q.id), ['parent']);
});

test('useFoodTrust.tsx questionnaire callbacks are ref-stabilized and guard unchanged answers & incomplete completion', () => {
  const fs = require('node:fs');
  const src = fs.readFileSync('src/hooks/useFoodTrust.tsx', 'utf8');
  assert.match(src, /const saveQuestionAnswer = useCallback\([\s\S]*?assessmentSessionRef\.current = updated;[\s\S]*?\[\]\s*\);/);
  assert.match(src, /const setAssessmentIndex = useCallback\(async \(index: number\) => \{[\s\S]*?assessmentSessionRef\.current = updated;[\s\S]*?\}, \[\]\);/);
  assert.match(src, /const completeHygieneAssessment = useCallback\(async \(\) => \{[\s\S]*?hasMissingRequired[\s\S]*?\[\]\s*\);/);
});
