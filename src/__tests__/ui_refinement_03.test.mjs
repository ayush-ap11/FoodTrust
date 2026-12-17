import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');
const {
  isValidEmailOptional,
  isValidPersonName,
  validateOwnerProfile,
} = require('../../.tmp-test/utils/validation.js');
const {
  ONBOARDING_STEPS,
  getOnboardingStepIndex,
} = require('../../.tmp-test/utils/navigation.js');

const ROOT = path.resolve(import.meta.dirname, '..', '..');

test('owner name validation supports English, Hindi, Marathi, single names, and rejects blank', () => {
  assert.equal(isValidPersonName('Rajesh Sharma'), true);
  assert.equal(isValidPersonName('राजेश शर्मा'), true);
  assert.equal(isValidPersonName('सुनिता देशमुख'), true);
  assert.equal(isValidPersonName('Om'), true);
  assert.equal(isValidPersonName("O'Connor-Patel"), true);
  assert.equal(isValidPersonName('   '), false);
  assert.equal(isValidPersonName('A'), false);
});

test('optional email and mandatory 18+ age confirmation behave as expected', () => {
  assert.equal(isValidEmailOptional(''), true);
  assert.equal(isValidEmailOptional('rajesh@example.com'), true);
  assert.equal(isValidEmailOptional('invalid-email'), false);

  const missingAge = validateOwnerProfile({
    fullName: 'Rajesh Sharma',
    mobileNumber: '9000000000',
    email: '',
    preferredLanguage: 'en',
    isAdultConfirmed: false,
    role: 'owner',
    experience: '3_5',
    foodSafetyTraining: 'yes',
    fostacCertified: 'no',
  });
  assert.ok(missingAge.adultConfirm);
});

test('Step 03 ownerProfile translations are complete across en, hi, mr', () => {
  for (const [code, dict] of [
    ['en', en],
    ['hi', hi],
    ['mr', mr],
  ]) {
    assert.ok(dict.ownerProfile.aboutHeading.trim().length > 0, `${code} aboutHeading`);
    assert.ok(dict.ownerProfile.aboutSubtitle.trim().length > 0, `${code} aboutSubtitle`);
    assert.ok(dict.ownerProfile.addEmailCta.trim().length > 0, `${code} addEmailCta`);
    assert.ok(dict.ownerProfile.adultShortLabel.trim().length > 0, `${code} adultShortLabel`);
    assert.ok(dict.ownerProfile.experienceHeading.trim().length > 0, `${code} experienceHeading`);
    assert.ok(dict.ownerProfile.roleQuestion.trim().length > 0, `${code} roleQuestion`);
    assert.ok(dict.ownerProfile.experienceQuestion.trim().length > 0, `${code} experienceQuestion`);
    assert.ok(dict.ownerProfile.trainingQuestion.trim().length > 0, `${code} trainingQuestion`);
    assert.ok(dict.ownerProfile.fostacQuestion.trim().length > 0, `${code} fostacQuestion`);
    assert.ok(dict.ownerProfile.fostacInfoBody.trim().length > 0, `${code} fostacInfoBody`);
    assert.ok(dict.ownerProfile.fostacLaterHint.trim().length > 0, `${code} fostacLaterHint`);
    assert.ok(dict.ownerProfile.completionMessage.trim().length > 0, `${code} completionMessage`);
  }

  assert.match(hi.ownerProfile.aboutHeading, /[\u0900-\u097F]/);
  assert.match(mr.ownerProfile.aboutHeading, /[\u0900-\u097F]/);
});

test('RoleSelectorSheet and ExperienceSlider preserve exact stored enum IDs', () => {
  const roleSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/onboarding/RoleSelectorSheet.tsx'),
    'utf8'
  );
  for (const role of ['owner', 'co_owner', 'manager', 'cook', 'food_safety_supervisor', 'other']) {
    assert.ok(roleSrc.includes(`'${role}'`), `Missing role ID ${role}`);
  }

  const sliderMathSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/onboarding/experienceSliderMath.ts'),
    'utf8'
  );
  const sliderSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/onboarding/ExperienceSlider.tsx'),
    'utf8'
  );
  for (const exp of ['lt_1', '1_3', '3_5', '5_10', 'gt_10']) {
    assert.ok(sliderMathSrc.includes(`'${exp}'`), `Missing experience ID ${exp}`);
  }
  assert.match(sliderSrc, /accessibilityRole="adjustable"/);
});

test('owner-profile screen preserves draft saving, edit mode, progress, FoSTaC info, and double-tap guard', () => {
  const ownerSrc = fs.readFileSync(
    path.join(ROOT, 'src/app/(onboarding)/owner-profile.tsx'),
    'utf8'
  );
  assert.match(ownerSrc, /OnboardingProgressBar/);
  assert.match(ownerSrc, /RoleSelectorSheet/);
  assert.match(ownerSrc, /ExperienceSlider/);
  assert.match(ownerSrc, /AnimatedSegmentedControl/);
  assert.match(ownerSrc, /fostacInfoVisible/);
  assert.match(ownerSrc, /ConfirmationDialog/);
  assert.match(ownerSrc, /submittingRef\.current/);
  assert.match(ownerSrc, /returnTo === 'review'/);
  assert.match(ownerSrc, /updateDraftProfile/);
  assert.equal(ONBOARDING_STEPS.length, 6);
  assert.equal(getOnboardingStepIndex('owner-profile'), 0);
});
