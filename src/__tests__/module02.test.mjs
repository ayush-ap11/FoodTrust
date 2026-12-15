import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  createEmptyProfile,
  isLegacyV1Profile,
  migrateLegacyV1ToDraft,
  sanitizeProfile,
} = require('../../.tmp-test/storage/migration.js');
const {
  getRelevantPracticeQuestions,
  getSuggestedFoodTypes,
} = require('../../.tmp-test/utils/foodQuestions.js');
const {
  getNextOnboardingStep,
  getOnboardingStepIndex,
  getPreviousOnboardingStep,
} = require('../../.tmp-test/utils/navigation.js');
const {
  fromKitLocale,
  fromKitOwnerPatch,
  toKitLocale,
  toKitOwner,
} = require('../../.tmp-test/features/foodtrustUI/adapter.js');
const { issues } = require('../../.tmp-test/features/foodtrustUI/model.js');
const {
  copyHoursToOtherSelectedDays,
  createDefaultDailySchedules,
  detectWorkingDaysPreset,
  formatOperatingHours,
  formatTime12Hour,
  getWorkingDaysForPreset,
  isOvernightPair,
  isOvernightSchedule,
  toMinutesFromMidnight,
} = require('../../.tmp-test/utils/timeFormat.js');
const {
  isValidEmailOptional,
  isValidEstablishmentYear,
  isValidIndianMobile,
  isValidIndianPin,
  isValidNonNegativeInt,
  isValidOperatingHours,
  validateBusinessAddress,
  validateBusinessCategories,
  validateBusinessProfile,
  validateFoodDetails,
  validateOwnerProfile,
} = require('../../.tmp-test/utils/validation.js');

test('mobile and PIN validation handles valid and invalid Indian formats', () => {
  assert.equal(isValidIndianMobile('9000000000'), true);
  assert.equal(isValidIndianMobile('6123456789'), true);
  assert.equal(isValidIndianMobile('5123456789'), false);
  assert.equal(isValidIndianMobile('90000'), false);

  assert.equal(isValidIndianPin('411001'), true);
  assert.equal(isValidIndianPin('011001'), false);
  assert.equal(isValidIndianPin('41100'), false);
});

test('owner profile validation rejects whitespace-only names, bad emails, and missing fields', () => {
  const profile = createEmptyProfile('9000000000', 'hi');
  profile.owner.fullName = '   ';
  profile.owner.email = 'not-an-email';

  const errors = validateOwnerProfile(profile.owner);
  assert.equal(errors.fullName, true);
  assert.equal(errors.email, true);
  assert.equal(errors.adultConfirm, true);
  assert.equal(errors.role, true);

  assert.equal(isValidEmailOptional(''), true);
  assert.equal(isValidEmailOptional('owner@foodtrust.in'), true);
});

test('business profile validation handles future years, negative counts, and overnight hours', () => {
  assert.equal(isValidEstablishmentYear('2020', 2026), true);
  assert.equal(isValidEstablishmentYear('2028', 2026), false);
  assert.equal(isValidEstablishmentYear('1850', 2026), false);

  assert.equal(isValidNonNegativeInt('0'), true);
  assert.equal(isValidNonNegativeInt('-3'), false);

  const profile = createEmptyProfile('9000000000', 'en');
  profile.business.businessName = '   ';
  profile.business.establishmentYear = '2030';
  profile.business.foodHandlersCount = '-1';
  profile.business.operatingHours = {
    ...profile.business.operatingHours,
    scheduleMode: 'same_every_day',
    is24Hours: false,
    openTime: { hour: 9, minute: 0, period: 'AM' },
    closeTime: { hour: 9, minute: 0, period: 'AM' },
  };
  profile.business.workingDays = [];
  profile.business.serviceTypes = [];

  const errors = validateBusinessProfile(profile.business, 2026);
  assert.equal(errors.businessName, true);
  assert.equal(errors.establishmentYear, true);
  assert.equal(errors.foodHandlers, true);
  assert.equal(errors.operatingHours, true);
  assert.equal(errors.workingDays, true);
  assert.equal(errors.serviceTypes, true);
});

test('12-hour time formatting, midnight/noon, and overnight schedule detection', () => {
  assert.equal(toMinutesFromMidnight({ hour: 12, minute: 0, period: 'AM' }), 0);
  assert.equal(toMinutesFromMidnight({ hour: 12, minute: 0, period: 'PM' }), 720);
  assert.equal(formatTime12Hour({ hour: 8, minute: 5, period: 'AM' }), '08:05 AM');
  assert.equal(formatTime12Hour({ hour: 11, minute: 30, period: 'PM' }), '11:30 PM');

  const overnightHours = {
    scheduleMode: 'same_every_day',
    is24Hours: false,
    openTime: { hour: 7, minute: 0, period: 'PM' },
    closeTime: { hour: 2, minute: 0, period: 'AM' },
    dailySchedules: createDefaultDailySchedules(),
  };
  assert.equal(isOvernightPair(overnightHours.openTime, overnightHours.closeTime), true);
  assert.equal(isOvernightSchedule(overnightHours), true);
  assert.equal(isValidOperatingHours(overnightHours, ['mon', 'tue']), true);
  assert.equal(formatOperatingHours(overnightHours, 'Open 24 hours'), '07:00 PM – 02:00 AM');
  assert.equal(
    formatOperatingHours({ ...overnightHours, scheduleMode: 'open_24_hours', is24Hours: true }, 'Open 24 hours'),
    'Open 24 hours'
  );
});

test('working days presets, custom daily schedules, and copy hours', () => {
  const allDays = getWorkingDaysForPreset('all_days');
  assert.equal(allDays.length, 7);
  assert.equal(detectWorkingDaysPreset(allDays), 'all_days');
  assert.equal(detectWorkingDaysPreset(getWorkingDaysForPreset('mon_fri')), 'mon_fri');
  assert.equal(detectWorkingDaysPreset(getWorkingDaysForPreset('mon_sat')), 'mon_sat');
  assert.equal(detectWorkingDaysPreset(['mon', 'wed', 'fri']), 'custom');

  const schedules = createDefaultDailySchedules(
    { hour: 9, minute: 0, period: 'AM' },
    { hour: 9, minute: 0, period: 'PM' },
    ['mon', 'tue', 'wed'],
    false
  );
  schedules.mon = {
    isOpen: true,
    is24Hours: false,
    openTime: { hour: 10, minute: 15, period: 'AM' },
    closeTime: { hour: 11, minute: 45, period: 'PM' },
  };
  const copied = copyHoursToOtherSelectedDays(schedules, 'mon', ['mon', 'tue', 'wed']);
  assert.deepEqual(copied.tue.openTime, { hour: 10, minute: 15, period: 'AM' });
  assert.deepEqual(copied.wed.closeTime, { hour: 11, minute: 45, period: 'PM' });
  assert.equal(copied.sun.isOpen, false);

  const byDayHours = {
    scheduleMode: 'different_by_day',
    is24Hours: false,
    openTime: { hour: 9, minute: 0, period: 'AM' },
    closeTime: { hour: 9, minute: 0, period: 'PM' },
    dailySchedules: copied,
  };
  assert.equal(isValidOperatingHours(byDayHours, ['mon', 'tue', 'wed']), true);
});

test('business categories validation requires description when Other is selected', () => {
  const missingPrimary = validateBusinessCategories({
    primaryCategory: '',
    secondaryCategories: [],
    otherCategoryDescription: '',
  });
  assert.equal(missingPrimary.primaryCategory, true);

  const missingOtherDesc = validateBusinessCategories({
    primaryCategory: 'other',
    secondaryCategories: [],
    otherCategoryDescription: '   ',
  });
  assert.equal(missingOtherDesc.otherDescription, true);

  const validOther = validateBusinessCategories({
    primaryCategory: 'other',
    secondaryCategories: ['bakery'],
    otherCategoryDescription: 'Millet snacks',
  });
  assert.deepEqual(validOther, {});
});

test('conditional food questions avoid irrelevant questions and validate answered set', () => {
  const vegBakeryQuestions = getRelevantPracticeQuestions({
    dietaryCategory: 'veg',
    foodTypes: ['bakery_products'],
    primaryCategory: 'bakery',
  });
  assert.equal(vegBakeryQuestions.includes('handlesRawMeat'), false);
  assert.equal(vegBakeryQuestions.includes('usesFryingOil'), false);
  assert.equal(vegBakeryQuestions.includes('preparesOnSite'), true);

  const nonVegChaatQuestions = getRelevantPracticeQuestions({
    dietaryCategory: 'both',
    foodTypes: ['chicken', 'chutneys_sauces', 'fried_food'],
    primaryCategory: 'pani_puri_chaat',
  });
  assert.equal(nonVegChaatQuestions.includes('handlesRawMeat'), true);
  assert.equal(nonVegChaatQuestions.includes('usesFryingOil'), true);
  assert.equal(nonVegChaatQuestions.includes('preparesFreshChutneys'), true);

  const suggestedVegRestaurant = getSuggestedFoodTypes('restaurant', [], 'veg');
  assert.equal(suggestedVegRestaurant.includes('chicken'), false);
  assert.equal(suggestedVegRestaurant.includes('cooked_rice'), true);

  const foodErrors = validateFoodDetails(
    {
      dietaryCategory: 'veg',
      foodTypes: ['bakery_products'],
      customFoodItems: [],
      practices: {
        preparesOnSite: true,
        storesPreparedFood: false,
      },
    },
    { primaryCategory: 'bakery', secondaryCategories: [], otherCategoryDescription: '' }
  );
  assert.equal(foodErrors.practices, true);
});

test('business address validation checks required fields and PIN code', () => {
  const errors = validateBusinessAddress({
    shopOrStallNumber: '',
    streetOrLocality: '  ',
    landmark: '',
    cityOrVillage: 'Pune',
    district: 'Pune',
    stateOrUt: '',
    pinCode: '000123',
  });
  assert.equal(errors.street, true);
  assert.equal(errors.state, true);
  assert.equal(errors.pin, true);
  assert.equal(errors.city, undefined);
});

test('legacy v1 profile migration preserves existing user data safely', () => {
  const legacy = {
    owner: 'Ramesh Patil',
    shop: 'Patil Vada Pav',
    food: 'Vada Pav, Bhajiya',
    city: 'Pune',
    pin: '411001',
  };
  assert.equal(isLegacyV1Profile(legacy), true);

  const draft = migrateLegacyV1ToDraft(legacy, '9000000000', 'mr');
  assert.equal(draft.lastStep, 'owner-profile');
  assert.equal(draft.profile.owner.fullName, 'Ramesh Patil');
  assert.equal(draft.profile.owner.mobileNumber, '9000000000');
  assert.equal(draft.profile.owner.preferredLanguage, 'mr');
  assert.equal(draft.profile.business.businessName, 'Patil Vada Pav');
  assert.deepEqual(draft.profile.foodDetails.customFoodItems, ['Vada Pav', 'Bhajiya']);
  assert.equal(draft.profile.address.cityOrVillage, 'Pune');
  assert.equal(draft.profile.address.pinCode, '411001');
  assert.deepEqual(draft.profile.business.workingDays, []);
  assert.equal(draft.profile.business.needsScheduleConfirmation, true);

  // Legacy v2 profile without scheduleMode/dailySchedules should migrate cleanly
  const legacyV2 = createEmptyProfile('9000000000', 'en');
  delete legacyV2.business.operatingHours.scheduleMode;
  delete legacyV2.business.operatingHours.dailySchedules;
  const repaired = sanitizeProfile(legacyV2);
  assert.equal(repaired.business.operatingHours.scheduleMode, 'same_every_day');
  assert.equal(repaired.business.operatingHours.dailySchedules.mon.isOpen, true);

  assert.equal(sanitizeProfile({ corrupted: true }), null);
});

test('onboarding navigation helpers return expected step order', () => {
  assert.equal(getOnboardingStepIndex('owner-profile'), 0);
  assert.equal(getNextOnboardingStep('owner-profile'), 'business-profile');
  assert.equal(getPreviousOnboardingStep('business-profile'), 'owner-profile');
  assert.equal(getNextOnboardingStep('profile-review'), null);
  assert.equal(getPreviousOnboardingStep('owner-profile'), null);
});

test('FoodTrustUI adapter maps owner fields and locales in both directions', () => {
  assert.equal(toKitLocale('mr'), 'mr');
  assert.equal(fromKitLocale('hi'), 'hi');

  const profile = createEmptyProfile('9000000000', 'en');
  profile.owner.fullName = 'Anita Joshi';
  profile.owner.email = 'anita@example.com';
  profile.owner.isAdultConfirmed = true;
  profile.owner.role = 'food_safety_supervisor';
  profile.owner.experience = '3_5';
  profile.owner.foodSafetyTraining = 'yes';
  profile.owner.fostacCertified = 'unsure';

  const kitOwner = toKitOwner(profile.owner);
  assert.equal(kitOwner.name, 'Anita Joshi');
  assert.equal(kitOwner.role, 'supervisor');
  assert.equal(kitOwner.years, '3to5');
  assert.equal(kitOwner.training, 'yes');
  assert.equal(kitOwner.fostac, 'unsure');

  const patched = fromKitOwnerPatch({
    role: 'coowner',
    years: '1to3',
    adult: false,
  });
  assert.equal(patched.role, 'co_owner');
  assert.equal(patched.experience, '1_3');
  assert.equal(patched.isAdultConfirmed, false);

  // Kit model rejects invalid OTP & phone
  assert.equal(issues('phone', kitOwner, '12345', '').phone, 'invalid');
  assert.equal(issues('code', kitOwner, '9000000000', '123').code, 'wrong');
});
