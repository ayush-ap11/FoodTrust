import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

const memoryStore = new Map();
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return {
      Platform: { OS: 'android', Version: 34 },
      StyleSheet: { create: (s) => s },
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
  if (request === 'react-native-url-polyfill/auto') return {};
  return originalLoad.call(this, request, parent, isMain);
};

const {
  MANDATORY_PHOTO_IDS,
  OPTIONAL_PHOTO_IDS,
  PREMISES_REQUIREMENT_CONFIG_VERSION,
  computeAssessmentOverallStatus,
  generatePhotographyRequirements,
  getChecklistProgress,
} = require('../../.tmp-test/utils/premisesChecklist.js');
const {
  calculateFoodTrustRating,
  scoreEvidenceComponent,
} = require('../../.tmp-test/features/rating/ratingEngine.js');
const {
  getOrComputeLatestRating,
} = require('../../.tmp-test/features/rating/ratingService.js');
const {
  saveRatingSnapshotLocal,
} = require('../../.tmp-test/features/rating/ratingRepository.js');
const {
  computeDashboardProgress,
} = require('../../.tmp-test/features/dashboard/services/dashboardProgressService.js');

function makeProfile(overrides = {}) {
  return {
    id: 'owner-b143',
    language: 'en',
    owner: {
      fullName: 'Aarav Sharma',
      phone: '9876543210',
      email: '',
      role: 'owner',
      yearsExperience: 4,
      ageConfirmed: true,
    },
    business: {
      businessName: 'Spice Garden',
      establishmentType: 'restaurant',
      establishmentYear: '2020',
      foodHandlersCount: '3',
      avgDailyCustomers: '50',
      prepLocation: 'on_site',
      serviceTypes: ['dine_in', 'takeaway'],
      workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
      operatingHours: {
        scheduleMode: 'same_every_day',
        is24Hours: false,
        openTime: '09:00',
        closeTime: '21:00',
        dailySchedules: {},
      },
      address: {
        shopNumber: '12',
        street: 'MG Road',
        city: 'Pune',
        state: 'Maharashtra',
        pinCode: '411001',
      },
      ...(overrides.business ?? {}),
    },
    address: {
      shopOrStallNumber: '12',
      streetOrLocality: 'MG Road',
      landmark: '',
      cityOrVillage: 'Pune',
      district: 'Pune',
      stateOrUt: 'Maharashtra',
      pinCode: '411001',
    },
    categories: {
      primaryCategory: 'restaurant',
      secondaryCategories: [],
      ...(overrides.categories ?? {}),
    },
    foodDetails: {
      dietaryCategory: 'both',
      foodTypes: ['cooked_meals', 'milk_dairy', 'fried_food'],
      practices: {
        usesRefrigeration: true,
        handlesRawMeat: true,
        usesFryingOil: true,
        usesIce: false,
        preparesFreshChutneys: true,
      },
      ...(overrides.foodDetails ?? {}),
    },
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  };
}

function makePhoto(id, category) {
  return {
    id,
    profileId: 'owner-b143',
    businessId: 'biz-b143',
    assessmentId: 'assess-b143',
    requirementId: category,
    category,
    localFileReference: `file:///data/user/0/app/files/photos/${id}.jpg`,
    thumbnailReference: `file:///data/user/0/app/files/photos/${id}_thumb.jpg`,
    captureSource: 'live_camera',
    capturedAtUtc: '2026-12-10T09:00:00.000Z',
    locationCapturedAtUtc: '2026-12-10T09:00:00.000Z',
    latitude: 18.5204,
    longitude: 73.8567,
    accuracyMeters: 12,
    locationStatus: 'captured',
    locationPrecision: 'precise',
    locationAccuracyTier: 'good',
    isStaleLocation: false,
    width: 1280,
    height: 960,
    fileSize: 245000,
    mimeType: 'image/jpeg',
    sha256: `sha-${id}`,
    evidenceStatus: 'SAVED_LOCALLY',
    createdAt: '2026-12-10T09:00:00.000Z',
    updatedAt: '2026-12-10T09:00:00.000Z',
    schemaVersion: 1,
  };
}

function makeQualifyingExam() {
  return {
    id: 'res-b143',
    ownerId: 'owner-b143',
    businessId: 'biz-b143',
    assessmentId: 'assess-b143',
    examSessionId: 'sess-b143',
    bankVersion: '2026.1.0-b101',
    markingConfigVersion: '1.0.0',
    executionMode: 'PRODUCTION',
    totalQuestions: 25,
    correctCount: 25,
    incorrectCount: 0,
    unansweredCount: 0,
    timedOutCount: 0,
    markedCount: 0,
    maximumMarks: 100,
    marksObtained: 100,
    percentage: 100,
    qualifyingPercentage: 60,
    performanceBand: 'EXCELLENT',
    qualificationStatus: 'QUALIFIED',
    startedAt: '2026-12-10T10:00:00.000Z',
    submittedAt: '2026-12-10T10:15:00.000Z',
    evaluatedAt: '2026-12-10T10:15:05.000Z',
    durationSeconds: 1200,
    evaluationStatus: 'EVALUATED',
    integrityStatus: 'VERIFIED',
    isPracticeOnly: false,
    topicResults: [],
  };
}

function buildStatesAndPhotos(ids) {
  const states = {};
  const photos = [];
  for (const id of ids) {
    const pid = `photo-${id}`;
    photos.push(makePhoto(pid, id));
    states[id] = {
      requirementId: id,
      status: 'captured',
      photoId: pid,
      reasonText: '',
      updatedAt: '2026-12-10T09:00:00.000Z',
    };
  }
  return { states, photos };
}

test('B14.3 defines exact 5 mandatory IDs and 17 optional IDs without overlap', () => {
  assert.equal(MANDATORY_PHOTO_IDS.length, 5);
  assert.equal(OPTIONAL_PHOTO_IDS.length, 17);
  const overlap = MANDATORY_PHOTO_IDS.filter((id) => OPTIONAL_PHOTO_IDS.includes(id));
  assert.equal(overlap.length, 0);
});

test('B14.3 progress: 0/5, 4/5, and 5/5 mandatory photos with 0 optional photos = 100%', () => {
  const reqs = generatePhotographyRequirements(makeProfile());
  const requiredIds = reqs.filter((r) => r.level === 'required').map((r) => r.id);
  assert.deepEqual(requiredIds, [...MANDATORY_PHOTO_IDS]);

  // 0 of 5
  const p0 = getChecklistProgress(reqs, {}, []);
  assert.equal(p0.total, 5);
  assert.equal(p0.completed, 0);
  assert.equal(p0.remaining, 5);
  assert.equal(computeAssessmentOverallStatus(p0), 'IN_PROGRESS');

  // 4 of 5
  const d4 = buildStatesAndPhotos(MANDATORY_PHOTO_IDS.slice(0, 4));
  const p4 = getChecklistProgress(reqs, d4.states, d4.photos);
  assert.equal(p4.total, 5);
  assert.equal(p4.completed, 4);
  assert.equal(p4.remaining, 1);
  assert.equal(computeAssessmentOverallStatus(p4), 'EVIDENCE_INCOMPLETE');

  // 5 of 5 mandatory + 0 optional = 100%
  const d5 = buildStatesAndPhotos(MANDATORY_PHOTO_IDS);
  const p5 = getChecklistProgress(reqs, d5.states, d5.photos);
  assert.equal(p5.total, 5);
  assert.equal(p5.completed, 5);
  assert.equal(p5.remaining, 0);
  assert.equal(p5.optionalCompleted, 0);
  assert.equal(computeAssessmentOverallStatus(p5), 'READY_FOR_REVIEW');
});

test('B14.3 optional photos give no bonus marks, and deleting optional vs mandatory updates completion & rating', () => {
  const profile = makeProfile();
  const reqs = generatePhotographyRequirements(profile);

  // 5 mandatory + 0 optional
  const fiveOnly = buildStatesAndPhotos(MANDATORY_PHOTO_IDS);
  const evFive = scoreEvidenceComponent({
    requirements: reqs,
    requirementStates: fiveOnly.states,
    photos: fiveOnly.photos,
  });
  assert.equal(evFive.component.score, 15);
  assert.equal(evFive.missingCount, 0);

  // 5 mandatory + all optional
  const allIds = reqs.map((r) => r.id);
  const fivePlusAllOptional = buildStatesAndPhotos(allIds);
  const evAll = scoreEvidenceComponent({
    requirements: reqs,
    requirementStates: fivePlusAllOptional.states,
    photos: fivePlusAllOptional.photos,
  });
  assert.equal(evAll.component.score, 15);
  assert.equal(evAll.missingCount, 0);

  // Deleting an optional photo keeps 5/5 (100%) and 15/15 score
  const afterOptionalDelete = { ...fivePlusAllOptional.states };
  delete afterOptionalDelete.REFRIGERATOR;
  const pAfterOptDel = getChecklistProgress(
    reqs,
    afterOptionalDelete,
    fivePlusAllOptional.photos.filter((p) => p.requirementId !== 'REFRIGERATOR')
  );
  assert.equal(pAfterOptDel.completed, 5);
  assert.equal(pAfterOptDel.remaining, 0);

  // Deleting a mandatory photo drops to 4/5 (80%) and lowers evidence score
  const afterMandDelete = { ...fiveOnly.states };
  delete afterMandDelete.SHOP_EXTERIOR;
  const pAfterMandDel = getChecklistProgress(
    reqs,
    afterMandDelete,
    fiveOnly.photos.filter((p) => p.requirementId !== 'SHOP_EXTERIOR')
  );
  assert.equal(pAfterMandDel.completed, 4);
  assert.equal(pAfterMandDel.remaining, 1);
  assert.equal(computeAssessmentOverallStatus(pAfterMandDel), 'EVIDENCE_INCOMPLETE');

  const evAfterMandDel = scoreEvidenceComponent({
    requirements: reqs,
    requirementStates: afterMandDelete,
    photos: fiveOnly.photos.filter((p) => p.requirementId !== 'SHOP_EXTERIOR'),
  });
  assert.equal(evAfterMandDel.component.score, 12);
  assert.equal(evAfterMandDel.missingCount, 1);
});

test('B14.3 missing/inaccessible mandatory photo file remains incomplete', () => {
  const reqs = generatePhotographyRequirements(makeProfile());
  const d5 = buildStatesAndPhotos(MANDATORY_PHOTO_IDS);
  const availableIds = new Set(d5.photos.slice(1).map((p) => p.id));

  const progress = getChecklistProgress(reqs, d5.states, d5.photos, availableIds);
  assert.equal(progress.completed, 4);
  assert.equal(progress.remaining, 1);
  assert.equal(progress.nextIncompleteId, MANDATORY_PHOTO_IDS[0]);
});

test('B14.3 adapts cleanly across business categories and preserves existing user photos & rating recalculation', async () => {
  memoryStore.clear();
  const homeProfile = makeProfile({
    business: { establishmentType: 'home_kitchen' },
    address: {
      shopOrStallNumber: '12',
      streetOrLocality: 'MG Road',
      landmark: '',
      cityOrVillage: 'Pune',
      district: 'Pune',
      stateOrUt: 'Maharashtra',
      pinCode: '411001',
    },
    categories: { primaryCategory: 'home_kitchen' },
  });
  const homeReqs = generatePhotographyRequirements(homeProfile);
  const homeRequired = homeReqs.filter((r) => r.level === 'required');
  assert.equal(homeRequired.length, 4);
  assert.ok(!homeRequired.some((r) => r.id === 'SHOP_EXTERIOR'));

  const streetProfile = makeProfile({
    business: { establishmentType: 'cart_stall' },
    address: {
      shopOrStallNumber: '12',
      streetOrLocality: 'MG Road',
      landmark: '',
      cityOrVillage: 'Pune',
      district: 'Pune',
      stateOrUt: 'Maharashtra',
      pinCode: '411001',
    },
    categories: { primaryCategory: 'street_food_vendor' },
  });
  const streetReqs = generatePhotographyRequirements(streetProfile);
  assert.equal(streetReqs.filter((r) => r.level === 'required').length, 5);

  // Dashboard progress & Rating & Certificate eligibility with 5 mandatory + 0 optional
  const restaurantProfile = makeProfile();
  const reqs = generatePhotographyRequirements(restaurantProfile);
  const d5 = buildStatesAndPhotos(MANDATORY_PHOTO_IDS);
  const dash = computeDashboardProgress({
    profile: restaurantProfile,
    registration: {
      registrationType: 'FSSAI_REGISTRATION',
      verificationStatus: 'VERIFIED',
      fostacTraining: { wantsToAddCertificate: false },
    },
    documents: [],
    premisesRequirements: reqs,
    premisesAssessment: {
      schemaVersion: 1,
      assessmentId: 'assess-b143',
      profileId: 'owner-b143',
      businessId: 'biz-b143',
      overallStatus: 'READY_FOR_REVIEW',
      requirements: d5.states,
      lastStep: 'photo-checklist',
      createdAt: '2026-12-10T09:00:00.000Z',
      updatedAt: '2026-12-10T09:00:00.000Z',
      completedAt: '2026-12-10T09:05:00.000Z',
    },
    premisesPhotos: d5.photos,
    applicableQuestions: [],
    assessmentSession: null,
  });
  assert.equal(dash.evidenceCompleted, 5);
  assert.equal(dash.evidenceTotal, 5);

  const rating = calculateFoodTrustRating({
    ownerId: 'owner-b143',
    businessId: 'biz-b143',
    assessmentId: 'assess-b143',
    examResult: makeQualifyingExam(),
    applicableQuestions: [],
    answers: {},
    premisesRequirements: reqs,
    requirementStates: d5.states,
    photos: d5.photos,
    registration: null,
    documents: [],
    isOfflineProvisional: false,
  });
  assert.ok(rating.sourceRevision.includes(PREMISES_REQUIREMENT_CONFIG_VERSION));
  assert.equal(rating.evidenceScore, 15);
  assert.ok(!rating.missingRequirements.includes('premises_evidence_incomplete'));
  assert.equal(rating.certificateReady, true);

  // Stale cached provisional snapshot from old 15-photo rule recalculates automatically
  await saveRatingSnapshotLocal({
    ...rating,
    evidenceScore: 5,
    overallScore: 55,
    starRating: 1,
    eligibilityStatus: 'INCOMPLETE',
    certificateReady: false,
    sourceRevision: 'FOODTRUST_RATING_V1|old-15-photo-revision',
  });
  const healed = await getOrComputeLatestRating({
    ownerId: 'owner-b143',
    businessId: 'biz-b143',
    cloudBusinessId: 'cloud-biz-b143',
    cloudAssessmentId: 'cloud-assess-b143',
    assessmentId: 'assess-b143',
    examResult: makeQualifyingExam(),
    applicableQuestions: [],
    answers: {},
    premisesRequirements: reqs,
    requirementStates: d5.states,
    photos: d5.photos,
    registration: null,
    documents: [],
  });
  assert.equal(healed.evidenceScore, 15);
  assert.ok(!healed.missingRequirements.includes('premises_evidence_incomplete'));
  assert.ok(healed.sourceRevision.includes(PREMISES_REQUIREMENT_CONFIG_VERSION));
});
