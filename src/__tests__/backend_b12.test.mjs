import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Module, { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);

const memoryStore = new Map();
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return {
      Platform: { OS: 'android', Version: 34 },
      AppState: { addEventListener: () => ({ remove: () => {} }) },
    };
  }
  if (request === '@react-native-async-storage/async-storage') {
    return {
      __esModule: true,
      default: {
        getItem: async (k) => memoryStore.get(k) ?? null,
        setItem: async (k, v) => {
          memoryStore.set(k, v);
        },
        removeItem: async (k) => {
          memoryStore.delete(k);
        },
        getAllKeys: async () => Array.from(memoryStore.keys()),
        multiRemove: async (keys) => {
          for (const k of keys) memoryStore.delete(k);
        },
      },
    };
  }
  if (request === 'expo-constants') {
    return { __esModule: true, default: { expoConfig: { extra: {} } } };
  }
  if (request === 'react-native-url-polyfill/auto') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const {
  calculateFoodTrustRating,
  computeStarRating,
  scoreEvidenceComponent,
  scoreExaminationComponent,
  scoreHygieneComponent,
  scoreRegistrationComponent,
  truncateToTwoDecimals,
} = require('../../.tmp-test/features/rating/ratingEngine.js');
const {
  loadLatestRatingSnapshot,
  loadRatingSnapshotHistory,
  markRatingSnapshotsStale,
  saveRatingSnapshotLocal,
} = require('../../.tmp-test/features/rating/ratingRepository.js');
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');

function makeExamResult(overrides = {}) {
  return {
    id: 'res-1',
    ownerId: 'owner-1',
    businessId: 'biz-1',
    assessmentId: 'assess-1',
    examSessionId: 'sess-1',
    bankVersion: '2026.1.0-b101',
    markingConfigVersion: '1.0.0',
    executionMode: 'PRODUCTION',
    totalQuestions: 25,
    correctCount: 22,
    incorrectCount: 3,
    unansweredCount: 0,
    timedOutCount: 0,
    markedCount: 0,
    maximumMarks: 100,
    marksObtained: 88,
    percentage: 88,
    qualifyingPercentage: 60,
    performanceBand: 'VERY_GOOD',
    qualificationStatus: 'QUALIFIED',
    startedAt: '2026-12-18T10:00:00.000Z',
    submittedAt: '2026-12-18T10:15:00.000Z',
    evaluatedAt: '2026-12-18T10:15:05.000Z',
    durationSeconds: 1200,
    evaluationStatus: 'EVALUATED',
    integrityStatus: 'VERIFIED_HOSTED',
    isPracticeOnly: false,
    topicResults: [],
    ...overrides,
  };
}

function makeHygieneFixture() {
  const applicableQuestions = [
    {
      id: 'PH_01_WASH_BEFORE_PREP',
      categoryId: 'personal_hygiene',
      type: 'binary',
      optionIds: ['yes', 'no'],
      required: true,
      applicability: { always: true },
      relatedPhotoCategories: ['HANDWASHING_AREA'],
      riskLevel: 'high',
      regulatorySource: 'FSSAI_SCHEDULE_4',
      contentVersion: 1,
      reviewStatus: 'reviewed',
    },
    {
      id: 'UE_04_DAMAGED_UTENSILS',
      categoryId: 'utensils_equipment',
      type: 'binary',
      optionIds: ['yes', 'no'],
      required: true,
      applicability: { always: true },
      relatedPhotoCategories: ['COOKING_UTENSILS'],
      riskLevel: 'high',
      regulatorySource: 'FSSAI_SCHEDULE_4',
      contentVersion: 1,
      reviewStatus: 'reviewed',
    },
    {
      id: 'WI_07_EDIBLE_ICE_SOURCE',
      categoryId: 'water_ice_safety',
      type: 'single_choice',
      optionIds: ['potable_ice', 'not_applicable'],
      required: false,
      applicability: { always: true },
      relatedPhotoCategories: ['ICE_STORAGE'],
      riskLevel: 'medium',
      regulatorySource: 'FSSAI_SCHEDULE_4',
      contentVersion: 1,
      reviewStatus: 'reviewed',
    },
  ];
  const answers = {
    PH_01_WASH_BEFORE_PREP: {
      questionId: 'PH_01_WASH_BEFORE_PREP',
      selectedOptionIds: ['yes'],
      updatedAt: '2026-12-18T10:00:00.000Z',
    },
    UE_04_DAMAGED_UTENSILS: {
      questionId: 'UE_04_DAMAGED_UTENSILS',
      // Safe answer for UE_04_DAMAGED_UTENSILS is NO!
      selectedOptionIds: ['no'],
      updatedAt: '2026-12-18T10:00:00.000Z',
    },
    WI_07_EDIBLE_ICE_SOURCE: {
      questionId: 'WI_07_EDIBLE_ICE_SOURCE',
      selectedOptionIds: ['not_applicable'],
      updatedAt: '2026-12-18T10:00:00.000Z',
    },
  };
  return { applicableQuestions, answers };
}

function makeEvidenceFixture() {
  const requirements = [
    { id: 'SHOP_EXTERIOR', level: 'required' },
    { id: 'PREPARATION_AREA', level: 'required' },
    { id: 'ICE_STORAGE', level: 'conditional' },
  ];
  const requirementStates = {
    SHOP_EXTERIOR: {
      requirementId: 'SHOP_EXTERIOR',
      status: 'captured',
      photoId: 'p1',
      reasonText: '',
      updatedAt: '2026-12-18T10:00:00.000Z',
    },
    PREPARATION_AREA: {
      requirementId: 'PREPARATION_AREA',
      status: 'captured',
      photoId: 'p2',
      reasonText: '',
      updatedAt: '2026-12-18T10:00:00.000Z',
    },
    ICE_STORAGE: {
      requirementId: 'ICE_STORAGE',
      status: 'not_applicable',
      photoId: null,
      reasonText: 'No ice',
      updatedAt: '2026-12-18T10:00:00.000Z',
    },
  };
  const photos = [
    { id: 'p1', requirementId: 'SHOP_EXTERIOR', evidenceStatus: 'SAVED_LOCALLY' },
    { id: 'p2', requirementId: 'PREPARATION_AREA', evidenceStatus: 'SAVED_LOCALLY' },
  ];
  return { requirements, requirementStates, photos };
}

test('B12 star rating boundary thresholds and no upward rounding', () => {
  assert.equal(computeStarRating(0), 0);
  assert.equal(computeStarRating(49.99), 0);
  assert.equal(computeStarRating(50), 1);
  assert.equal(computeStarRating(59.99), 1);
  assert.equal(computeStarRating(60), 2);
  assert.equal(computeStarRating(69.99), 2);
  assert.equal(computeStarRating(70), 3);
  assert.equal(computeStarRating(79.99), 3);
  assert.equal(computeStarRating(80), 4);
  assert.equal(computeStarRating(89.99), 4);
  assert.equal(computeStarRating(90), 5);
  assert.equal(computeStarRating(100), 5);

  // 89.996 must truncate to 89.99 (4 stars), never round up to 90.00 (5 stars)
  const truncated = truncateToTwoDecimals(89.996);
  assert.equal(truncated, 89.99);
  assert.equal(computeStarRating(truncated), 4);
});

test('B12 examination knowledge excludes practice, incomplete, and unverified marks', () => {
  assert.equal(scoreExaminationComponent(null).score, 0);
  assert.equal(scoreExaminationComponent(makeExamResult({ evaluationStatus: 'PENDING_EVALUATION' })).score, 0);
  assert.equal(scoreExaminationComponent(makeExamResult({ isPracticeOnly: true })).score, 0);
  assert.equal(scoreExaminationComponent(makeExamResult({ marksObtained: 86, maximumMarks: 100 })).score, 43);
});

test('B12 hygiene scoring handles safe NO answers, not_applicable, required unanswered, and critical flags', () => {
  const { applicableQuestions, answers } = makeHygieneFixture();
  const full = scoreHygieneComponent({ applicableQuestions, answers });
  assert.equal(full.component.score, 25);
  assert.equal(full.missingRequiredQuestionIds.length, 0);
  assert.equal(full.criticalUnsafeQuestionIds.length, 0);

  // Unsafe YES on UE_04_DAMAGED_UTENSILS triggers critical flag & drops points
  const unsafe = scoreHygieneComponent({
    applicableQuestions,
    answers: {
      ...answers,
      UE_04_DAMAGED_UTENSILS: {
        questionId: 'UE_04_DAMAGED_UTENSILS',
        selectedOptionIds: ['yes'],
        updatedAt: '2026-12-18T10:00:00.000Z',
      },
    },
  });
  assert.equal(unsafe.component.score, 12.5);
  assert.deepEqual(unsafe.criticalUnsafeQuestionIds, ['UE_04_DAMAGED_UTENSILS']);

  // Missing required question blocks finalization
  const missingReq = scoreHygieneComponent({
    applicableQuestions,
    answers: { WI_07_EDIBLE_ICE_SOURCE: answers.WI_07_EDIBLE_ICE_SOURCE },
  });
  assert.equal(missingReq.missingRequiredQuestionIds.length, 2);
});

test('B12 evidence and registration components handle missing, rejected, and unverified docs', () => {
  const ev = makeEvidenceFixture();
  const completeEv = scoreEvidenceComponent(ev);
  assert.equal(completeEv.component.score, 15);
  assert.equal(completeEv.component.verified, false);

  const rejectedEv = scoreEvidenceComponent({
    ...ev,
    photos: [
      { id: 'p1', requirementId: 'SHOP_EXTERIOR', evidenceStatus: 'NEEDS_REVIEW' },
      { id: 'p2', requirementId: 'PREPARATION_AREA', evidenceStatus: 'SAVED_LOCALLY' },
    ],
  });
  assert.equal(rejectedEv.rejectedCount, 1);
  assert.equal(rejectedEv.component.score, 7.5);

  const missingEv = scoreEvidenceComponent({
    ...ev,
    requirementStates: { SHOP_EXTERIOR: ev.requirementStates.SHOP_EXTERIOR },
    photos: [ev.photos[0]],
  });
  assert.equal(missingEv.missingCount, 1);

  // Uploaded but unverified documents earn 0 points (never fabricate verification)
  const unverifiedReg = scoreRegistrationComponent({
    registration: { registrationType: 'FSSAI_REGISTRATION', verificationStatus: 'SAVED_LOCALLY' },
    documents: [
      { category: 'fssai_certificate', verificationStatus: 'SAVED_LOCALLY' },
      { category: 'fostac_certificate', verificationStatus: 'PENDING_REVIEW' },
    ],
  });
  assert.equal(unverifiedReg.component.score, 0);

  const verifiedReg = scoreRegistrationComponent({
    registration: { registrationType: 'FSSAI_REGISTRATION', verificationStatus: 'VERIFIED' },
    documents: [{ category: 'fostac_certificate', verificationStatus: 'VERIFIED' }],
  });
  assert.equal(verifiedReg.component.score, 10);
});

test('B12 eligibility handles failed exam, pending review, invalidated exam, incomplete, and offline provisional', () => {
  const { applicableQuestions, answers } = makeHygieneFixture();
  const ev = makeEvidenceFixture();

  const baseInput = {
    ownerId: 'owner-1',
    businessId: 'biz-1',
    assessmentId: 'assess-1',
    examResult: makeExamResult({ marksObtained: 86, maximumMarks: 100 }),
    applicableQuestions,
    answers,
    premisesRequirements: ev.requirements,
    requirementStates: ev.requirementStates,
    photos: ev.photos,
    registration: { registrationType: 'FSSAI_REGISTRATION', verificationStatus: 'VERIFIED' },
    documents: [],
  };

  // 43 + 25 + 15 + 7 = 90 -> 5 stars QUALIFIED
  const qualified = calculateFoodTrustRating(baseInput);
  assert.equal(qualified.overallScore, 90);
  assert.equal(qualified.starRating, 5);
  assert.equal(qualified.eligibilityStatus, 'QUALIFIED');
  assert.equal(qualified.certificateReady, true);

  // Failed exam -> NOT_QUALIFIED, certificateReady false
  const failed = calculateFoodTrustRating({
    ...baseInput,
    examResult: makeExamResult({ marksObtained: 40, qualificationStatus: 'NEEDS_IMPROVEMENT' }),
  });
  assert.equal(failed.eligibilityStatus, 'NOT_QUALIFIED');
  assert.equal(failed.certificateReady, false);

  // Pending integrity review -> UNDER_REVIEW
  const review = calculateFoodTrustRating({
    ...baseInput,
    examResult: makeExamResult({ integrityStatus: 'UNDER_REVIEW', qualificationStatus: 'UNDER_REVIEW' }),
  });
  assert.equal(review.eligibilityStatus, 'UNDER_REVIEW');
  assert.equal(review.certificateReady, false);

  // Invalidated exam -> NOT_QUALIFIED
  const invalidated = calculateFoodTrustRating({
    ...baseInput,
    examResult: makeExamResult({ qualificationStatus: 'EVALUATION_FAILED' }),
  });
  assert.equal(invalidated.eligibilityStatus, 'NOT_QUALIFIED');
  assert.equal(invalidated.certificateReady, false);

  // Offline provisional -> PROVISIONAL, certificateReady false
  const offline = calculateFoodTrustRating({ ...baseInput, isOfflineProvisional: true });
  assert.equal(offline.eligibilityStatus, 'PROVISIONAL');
  assert.equal(offline.certificateReady, false);

  // Practice exam -> INCOMPLETE when practice not allowed
  const practice = calculateFoodTrustRating({
    ...baseInput,
    examResult: makeExamResult({ isPracticeOnly: true }),
    allowPracticeExam: false,
  });
  assert.equal(practice.eligibilityStatus, 'INCOMPLETE');
});

test('B12 snapshot repository preserves history, deduplicates, handles stale & account isolation, and matches SQL/i18n', async () => {
  memoryStore.clear();
  const { applicableQuestions, answers } = makeHygieneFixture();
  const ev = makeEvidenceFixture();

  const s1 = calculateFoodTrustRating({
    ownerId: 'owner-A',
    businessId: 'biz-A',
    assessmentId: 'assess-A',
    examResult: makeExamResult({ examSessionId: 'sess-1', marksObtained: 80 }),
    applicableQuestions,
    answers,
    premisesRequirements: ev.requirements,
    requirementStates: ev.requirementStates,
    photos: ev.photos,
    registration: { registrationType: 'NOT_REGISTERED', verificationStatus: 'NOT_PROVIDED' },
    documents: [],
  });

  await saveRatingSnapshotLocal(s1);
  // Duplicate save with same sourceRevision must not duplicate
  await saveRatingSnapshotLocal(s1);
  assert.equal((await loadRatingSnapshotHistory('owner-A', 'biz-A')).length, 1);

  // New retake updates rating and marks previous snapshot SUPERSEDED (historical preservation)
  const s2 = calculateFoodTrustRating({
    ownerId: 'owner-A',
    businessId: 'biz-A',
    assessmentId: 'assess-A',
    examResult: makeExamResult({ examSessionId: 'sess-2', marksObtained: 92 }),
    applicableQuestions,
    answers,
    premisesRequirements: ev.requirements,
    requirementStates: ev.requirementStates,
    photos: ev.photos,
    registration: { registrationType: 'NOT_REGISTERED', verificationStatus: 'NOT_PROVIDED' },
    documents: [],
  });
  await saveRatingSnapshotLocal(s2);

  const historyA = await loadRatingSnapshotHistory('owner-A', 'biz-A');
  assert.equal(historyA.length, 2);
  assert.equal(historyA[0].examAttemptId, 'sess-2');
  assert.equal(historyA[1].eligibilityStatus, 'SUPERSEDED');

  // Account switching isolation
  assert.equal(await loadLatestRatingSnapshot('owner-B', 'biz-A'), null);

  // Mark stale when sourceRevision changes
  await markRatingSnapshotsStale('owner-A', 'biz-A', 'modified_rev');
  const latestAfterStale = await loadLatestRatingSnapshot('owner-A', 'biz-A');
  assert.equal(latestAfterStale?.isStale, true);

  // Multilingual completeness
  for (const dict of [en, hi, mr]) {
    assert.ok(dict.foodTrustRating.title);
    assert.ok(dict.foodTrustRating.statuses.QUALIFIED);
    assert.ok(dict.foodTrustRating.statuses.UNDER_REVIEW);
    assert.ok(dict.foodTrustRating.breakdown.examination);
  }

  // SQL migration contract check
  const sqlSrc = readFileSync(resolve('supabase/b12/01_rating_engine.sql'), 'utf8');
  assert.match(sqlSrc, /ft_rating_snapshots/);
  assert.match(sqlSrc, /ft_calculate_rating_v1/);
  assert.match(sqlSrc, /ft_compute_star_rating_v1/);
});
