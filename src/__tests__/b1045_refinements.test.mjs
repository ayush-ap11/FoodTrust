import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);

const {
  getReturnTabRoute,
  normalizeReturnOrigin,
} = require('../../.tmp-test/utils/navigation.js');

const {
  DEFAULT_QUESTIONNAIRE_MODE,
  ESSENTIAL_TARGET_COUNT,
  getApplicableQuestions,
  selectEssentialQuestions,
} = require('../../.tmp-test/features/assessment/engine/applicabilityEngine.js');

const { QUESTION_BANK } = require('../../.tmp-test/features/assessment/data/questionBank.js');
const { computeAssessmentProgress } = require('../../.tmp-test/features/assessment/services/assessmentProgressService.js');
const { createEmptyProfile } = require('../../.tmp-test/storage/migration.js');

const ALL_17_CATEGORIES = [
  'tea_coffee_stall',
  'pani_puri_chaat',
  'fried_snacks_vendor',
  'juice_fruit_centre',
  'restaurant',
  'dhaba',
  'fast_food_stall',
  'sweet_shop_mithai',
  'bakery',
  'tiffin_service',
  'cloud_kitchen',
  'catering_service',
  'meat_fish_poultry',
  'dairy_milk_parlour',
  'ice_cream_kulfi',
  'beverages_soda',
  'packaged_dry_snacks',
];

test('ProgressIndicator removes excessive dots and uses minimal 4dp horizontal bar', () => {
  const src = readFileSync(resolve('src/components/ui/ProgressIndicator.tsx'), 'utf8');
  assert.equal(src.includes('dotsRow'), false);
  assert.equal(src.includes('stepDot'), false);
  assert.ok(src.includes('height: 4'));
  assert.ok(src.includes('accessibilityRole="progressbar"'));
  assert.ok(src.includes('{percent}%'));
});

test('Origin-aware navigation helpers resolve assessment, home, and profile cleanly', () => {
  assert.equal(normalizeReturnOrigin('assessment', 'home'), 'assessment');
  assert.equal(normalizeReturnOrigin(['assessment'], 'profile'), 'assessment');
  assert.equal(normalizeReturnOrigin('profile', 'home'), 'profile');
  assert.equal(normalizeReturnOrigin(undefined, 'profile'), 'profile');
  assert.equal(normalizeReturnOrigin('invalid', 'home'), 'home');

  assert.equal(getReturnTabRoute('assessment'), '/(main)/assessment');
  assert.equal(getReturnTabRoute('home'), '/(main)/home');
  assert.equal(getReturnTabRoute('profile'), '/(main)/profile');

  const assessmentHubSrc = readFileSync(resolve('src/app/(main)/assessment.tsx'), 'utf8');
  assert.ok(assessmentHubSrc.includes("returnTo: 'assessment'"));

  for (const rel of [
    'src/app/(assessment)/questionnaire.tsx',
    'src/app/(assessment)/completion.tsx',
    'src/app/(premises)/photo-checklist.tsx',
    'src/app/(premises)/premises-introduction.tsx',
    'src/app/(registration)/registration-status.tsx',
    'src/app/(registration)/registration-summary.tsx',
    'src/app/(exam)/overview.tsx',
  ]) {
    const screenSrc = readFileSync(resolve(rel), 'utf8');
    assert.ok(screenSrc.includes('normalizeReturnOrigin'), `${rel} missing normalizeReturnOrigin`);
  }
});

test('80/20 ESSENTIAL mode preserves 72-question bank and selects 11 tailored questions across all 17 categories', () => {
  assert.equal(QUESTION_BANK.length, 72);
  assert.equal(DEFAULT_QUESTIONNAIRE_MODE, 'ESSENTIAL');
  assert.equal(ESSENTIAL_TARGET_COUNT, 11);

  for (const cat of ALL_17_CATEGORIES) {
    const profile = createEmptyProfile('9000000000', 'en');
    profile.categories.primaryCategory = cat;
    const essential = selectEssentialQuestions(profile, {});
    const full = getApplicableQuestions(profile, {});

    assert.equal(essential.length, 11, `Expected 11 essential questions for ${cat}, got ${essential.length}`);
    assert.ok(full.length > essential.length, `FULL mode should remain larger than ESSENTIAL for ${cat}`);

    // No duplicates
    const uniqueIds = new Set(essential.map((q) => q.id));
    assert.equal(uniqueIds.size, essential.length);

    // Deterministic ordering
    const essentialAgain = selectEssentialQuestions(profile, {});
    assert.deepEqual(
      essential.map((q) => q.id),
      essentialAgain.map((q) => q.id)
    );
  }
});

test('ESSENTIAL selection prioritizes business-relevant questions and computes 7/11 progress', () => {
  const teaProfile = createEmptyProfile('9000000000', 'en');
  teaProfile.categories.primaryCategory = 'tea_coffee_stall';
  teaProfile.foodDetails.foodTypes = ['beverages', 'milk_dairy'];
  const teaIds = selectEssentialQuestions(teaProfile, {}).map((q) => q.id);
  assert.equal(teaIds.includes('BS_04_TEA_MILK_BOILING'), true);
  assert.equal(teaIds.includes('BS_08_RAW_MEAT_CHILLING'), false);

  const chaatProfile = createEmptyProfile('9000000000', 'en');
  chaatProfile.categories.primaryCategory = 'pani_puri_chaat';
  chaatProfile.foodDetails.practices = { preparesFreshChutneys: true };
  const chaatIds = selectEssentialQuestions(chaatProfile, {}).map((q) => q.id);
  assert.equal(chaatIds.includes('BS_01_PANI_WATER_PREP'), true);

  const answers = {};
  for (let i = 0; i < 7; i += 1) {
    answers[teaIds[i]] = {
      questionId: teaIds[i],
      selectedOptionIds: ['yes'],
      updatedAt: '2026-12-17T06:00:00.000Z',
    };
  }
  const progress = computeAssessmentProgress(teaIds, answers);
  assert.equal(progress.answeredCount, 7);
  assert.equal(progress.totalApplicable, 11);
  assert.equal(progress.remainingCount, 4);
  assert.equal(Math.round(progress.ratio * 100), Math.round((7 / 11) * 100));
});
