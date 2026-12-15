import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

const { QUESTION_BANK } = require('../../.tmp-test/features/assessment/data/questionBank.js');
const {
  getApplicableQuestions,
} = require('../../.tmp-test/features/assessment/engine/applicabilityEngine.js');
const {
  computeAssessmentProgress,
} = require('../../.tmp-test/features/assessment/services/assessmentProgressService.js');
const {
  generateRecommendations,
} = require('../../.tmp-test/features/assessment/services/recommendationService.js');
const {
  sanitizeAssessmentSession,
} = require('../../.tmp-test/features/assessment/services/assessmentRepository.js');
const {
  computeDashboardProgress,
} = require('../../.tmp-test/features/dashboard/services/dashboardProgressService.js');
const {
  determineNextAction,
} = require('../../.tmp-test/features/dashboard/services/nextActionEngine.js');
const { createEmptyProfile } = require('../../.tmp-test/storage/migration.js');
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');

test('question bank has at least 70 unique questions and full EN/HI/MR translations', () => {
  assert.ok(QUESTION_BANK.length >= 70, `Expected >=70 questions, got ${QUESTION_BANK.length}`);
  const ids = QUESTION_BANK.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, 'Question IDs must be unique');

  for (const dict of [en, hi, mr]) {
    for (const q of QUESTION_BANK) {
      assert.ok(dict.assessment.questions[q.id], `Missing question translation: ${q.id}`);
      assert.ok(dict.assessment.categories[q.categoryId], `Missing category: ${q.categoryId}`);
      for (const opt of q.optionIds) {
        assert.ok(dict.assessment.options[opt], `Missing option translation: ${opt}`);
      }
      if (q.recommendationId) {
        assert.ok(
          dict.assessment.ui.recTitles[q.recommendationId],
          `Missing recommendation title: ${q.recommendationId}`
        );
      }
    }
  }
});

test('representative business scenarios receive tailored applicable questions', () => {
  // 1. Vegetarian tea stall
  const teaProfile = createEmptyProfile('9000000000', 'en');
  teaProfile.categories.primaryCategory = 'tea_coffee_stall';
  teaProfile.foodDetails.dietaryCategory = 'veg';
  teaProfile.foodDetails.foodTypes = ['beverages', 'milk_dairy'];
  const teaIds = getApplicableQuestions(teaProfile).map((q) => q.id);
  assert.equal(teaIds.includes('BS_04_TEA_MILK_BOILING'), true);
  assert.equal(teaIds.includes('BS_08_RAW_MEAT_CHILLING'), false);

  // 2. Pani puri cart
  const chaatProfile = createEmptyProfile('9000000000', 'en');
  chaatProfile.categories.primaryCategory = 'pani_puri_chaat';
  chaatProfile.foodDetails.dietaryCategory = 'veg';
  chaatProfile.foodDetails.foodTypes = ['chutneys_sauces', 'fried_food'];
  chaatProfile.foodDetails.practices = { preparesFreshChutneys: true };
  const chaatIds = getApplicableQuestions(chaatProfile).map((q) => q.id);
  assert.equal(chaatIds.includes('BS_01_PANI_WATER_PREP'), true);
  assert.equal(chaatIds.includes('BS_03_PANI_SERVING_HAND'), true);

  // 3. Juice centre
  const juiceProfile = createEmptyProfile('9000000000', 'en');
  juiceProfile.categories.primaryCategory = 'juice_fruit_centre';
  juiceProfile.foodDetails.foodTypes = ['cut_fruits', 'ice_drinks'];
  juiceProfile.foodDetails.practices = { usesIce: true };
  const juiceIds = getApplicableQuestions(juiceProfile).map((q) => q.id);
  assert.equal(juiceIds.includes('BS_06_JUICE_FRUIT_SORTING'), true);
  assert.equal(juiceIds.includes('BS_07_JUICER_CLEANING'), true);
  assert.equal(juiceIds.includes('WI_07_EDIBLE_ICE_SOURCE'), true);

  // 4. Non-veg restaurant
  const nonVegProfile = createEmptyProfile('9000000000', 'en');
  nonVegProfile.categories.primaryCategory = 'restaurant';
  nonVegProfile.foodDetails.dietaryCategory = 'both';
  nonVegProfile.foodDetails.foodTypes = ['chicken', 'cooked_rice'];
  nonVegProfile.foodDetails.practices = { handlesRawMeat: true, usesRefrigeration: true };
  const nonVegIds = getApplicableQuestions(nonVegProfile).map((q) => q.id);
  assert.equal(nonVegIds.includes('BS_08_RAW_MEAT_CHILLING'), true);
  assert.equal(nonVegIds.includes('BS_10_SEPARATE_MEAT_PREP_ZONE'), true);

  // 5. Bakery + 6. Tiffin service
  const bakeryProfile = createEmptyProfile('9000000000', 'en');
  bakeryProfile.categories.primaryCategory = 'bakery';
  bakeryProfile.foodDetails.foodTypes = ['bakery_products', 'eggs'];
  const bakeryIds = getApplicableQuestions(bakeryProfile).map((q) => q.id);
  assert.equal(bakeryIds.includes('BS_11_CREAM_PASTRY_STORAGE'), true);
  assert.equal(bakeryIds.includes('BS_12_EGG_HANDLING'), true);

  const tiffinProfile = createEmptyProfile('9000000000', 'en');
  tiffinProfile.categories.primaryCategory = 'tiffin_service';
  tiffinProfile.business.serviceTypes = ['home_delivery'];
  const tiffinIds = getApplicableQuestions(tiffinProfile).map((q) => q.id);
  assert.equal(tiffinIds.includes('BS_14_FOOD_TRANSPORT_BOXES'), true);
  assert.equal(tiffinIds.includes('BS_15_DELIVERY_PACKAGING_QUALITY'), true);
});

test('conditional follow-up questions recalculate dynamically', () => {
  const profile = createEmptyProfile('9000000000', 'en');
  profile.foodDetails.foodTypes = ['milk_dairy'];
  profile.foodDetails.practices = { usesRefrigeration: true };

  const before = getApplicableQuestions(profile, {}).map((q) => q.id);
  assert.equal(before.includes('FP_08_TEMPERATURE_CHECK'), false);

  const after = getApplicableQuestions(profile, {
    FP_07_REFRIGERATION_PRACTICE: {
      questionId: 'FP_07_REFRIGERATION_PRACTICE',
      selectedOptionIds: ['working_fridge_clean'],
      updatedAt: '2026-12-15T14:00:00Z',
    },
  }).map((q) => q.id);
  assert.equal(after.includes('FP_08_TEMPERATURE_CHECK'), true);
});

test('rule-based recommendation engine produces deduplicated actionable items', () => {
  const profile = createEmptyProfile('9000000000', 'en');
  const applicable = getApplicableQuestions(profile, {});
  const answers = {
    PH_03_AFTER_HANDLING_CASH: {
      questionId: 'PH_03_AFTER_HANDLING_CASH',
      selectedOptionIds: ['handle_food_directly'],
      updatedAt: '2026-12-15T14:00:00Z',
    },
    CW_05_COVERED_WASTE_BINS: {
      questionId: 'CW_05_COVERED_WASTE_BINS',
      selectedOptionIds: ['no'],
      updatedAt: '2026-12-15T14:00:00Z',
    },
    UE_06_CLEANING_FREQUENCY: {
      questionId: 'UE_06_CLEANING_FREQUENCY',
      selectedOptionIds: ['unsure'],
      updatedAt: '2026-12-15T14:00:00Z',
    },
  };

  const recs = generateRecommendations({
    applicableQuestions: applicable,
    answers,
    premisesAssessment: null,
    photos: [],
  });
  const recIds = recs.map((r) => r.id);
  assert.equal(recIds.includes('REC_WASH_AFTER_CASH'), true);
  assert.equal(recIds.includes('REC_USE_COVERED_WASTE_BINS'), true);
  assert.equal(recIds.includes('REC_CLEAN_UTENSILS_REGULARLY'), true);
  assert.equal(new Set(recIds).size, recIds.length);
});

test('dashboard progress calculation handles weights, unregistered users, and zero denominators', () => {
  const zeroProgress = computeDashboardProgress({
    profile: null,
    registration: null,
    premisesRequirements: [],
    premisesAssessment: null,
    premisesPhotos: [],
    assessmentSession: null,
  });
  assert.equal(zeroProgress.overallPercent, 0);

  const qProgressEmpty = computeAssessmentProgress([], {});
  assert.equal(qProgressEmpty.ratio, 0);

  // Full profile + completed unregistered declaration + 1/2 photos + 1/2 questions
  const profile = createEmptyProfile('9000000000', 'en');
  profile.owner = {
    fullName: 'Rajesh Sharma',
    mobileNumber: '9000000000',
    email: '',
    preferredLanguage: 'en',
    isAdultConfirmed: true,
    role: 'owner',
    experience: '3_5',
    foodSafetyTraining: 'yes',
    fostacCertified: 'no',
  };
  profile.business.businessName = 'Sharma Tea';
  profile.business.establishmentYear = '2020';
  profile.business.establishmentType = 'permanent_shop';
  profile.business.foodHandlersCount = '2';
  profile.business.avgDailyCustomers = '80';
  profile.business.prepLocation = 'at_shop';
  profile.business.serviceTypes = ['takeaway'];
  profile.categories.primaryCategory = 'tea_coffee_stall';
  profile.foodDetails = {
    dietaryCategory: 'veg',
    foodTypes: ['beverages'],
    customFoodItems: [],
    practices: {
      preparesOnSite: true,
      storesPreparedFood: false,
      usesRefrigeration: false,
      usesFryingOil: false,
      usesIce: false,
      preparesFreshChutneys: false,
    },
  };
  profile.address = {
    shopOrStallNumber: '12',
    streetOrLocality: 'MG Road',
    landmark: '',
    cityOrVillage: 'Pune',
    district: 'Pune',
    stateOrUt: 'Maharashtra',
    pinCode: '411001',
  };

  const progress = computeDashboardProgress({
    profile,
    registration: {
      registrationType: 'NOT_REGISTERED',
      completedAt: '2026-12-15T14:00:00Z',
    },
    premisesRequirements: [
      { id: 'SHOP_EXTERIOR', level: 'required', allowFacilityUnavailable: false, allowNotApplicable: false },
      { id: 'WATER_SOURCE', level: 'required', allowFacilityUnavailable: true, allowNotApplicable: false },
    ],
    premisesAssessment: {
      requirements: {
        SHOP_EXTERIOR: { requirementId: 'SHOP_EXTERIOR', status: 'captured', photoId: 'p1', reasonText: '', updatedAt: '' },
      },
    },
    premisesPhotos: [{ id: 'p1', locationStatus: 'captured' }],
    assessmentSession: {
      applicableQuestionIds: ['Q1', 'Q2'],
      answers: {
        Q1: { questionId: 'Q1', selectedOptionIds: ['yes'], updatedAt: '' },
      },
    },
  });

  // 20 (profile) + 15 (reg) + 15 (0.5 * 30) + 17.5 (0.5 * 35) = 67.5 -> 68%
  assert.equal(progress.overallPercent, 68);
});

test('next action engine prioritises steps and handles camera permission denial', () => {
  const baseProgress = {
    overallPercent: 35,
    profileRatio: 1,
    registrationRatio: 1,
    evidenceRatio: 0,
    questionnaireRatio: 0,
    isProfileComplete: true,
    isRegistrationDeclared: true,
    evidenceCompleted: 0,
    evidenceTotal: 4,
    evidenceCaptured: 0,
    questionnaireAnswered: 0,
    questionnaireTotal: 20,
  };

  assert.equal(
    determineNextAction({ progress: baseProgress }).route,
    '/(premises)/premises-introduction'
  );

  // Skip camera if permanently denied so user is never trapped in a loop
  assert.equal(
    determineNextAction({ progress: baseProgress, cameraDeniedPermanently: true }).route,
    '/(assessment)/questionnaire'
  );
});

test('assessment session migration recovers safely without losing answers', () => {
  const profile = createEmptyProfile('9000000000', 'en');
  const raw = {
    answers: {
      UE_04_DAMAGED_UTENSILS: {
        questionId: 'UE_04_DAMAGED_UTENSILS',
        selectedOptionIds: ['no'],
        updatedAt: '2026-12-15T14:00:00Z',
      },
    },
    currentIndex: 999,
  };
  const sanitized = sanitizeAssessmentSession(raw, profile);
  assert.ok(sanitized);
  assert.equal(sanitized.answers.UE_04_DAMAGED_UTENSILS.selectedOptionIds[0], 'no');
  assert.ok(sanitized.currentIndex < sanitized.applicableQuestionIds.length);
  assert.equal(sanitizeAssessmentSession(null, profile), null);
});
