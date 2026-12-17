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
  INDIAN_STATES_AND_UTS,
  searchIndianStates,
} = require('../../.tmp-test/constants/indianStates.js');
const {
  formatBusinessAddress,
  offlinePostalLookupService,
  parseIndianLocationSuggestion,
} = require('../../.tmp-test/utils/addressHelpers.js');
const { normalizeDevanagariDigits } = require('../../.tmp-test/utils/timeFormat.js');
const {
  isValidIndianPin,
  validateBusinessAddress,
} = require('../../.tmp-test/utils/validation.js');

const ROOT = path.resolve(import.meta.dirname, '..', '..');

test('PIN code validation, Devanagari normalization, and offline postal lookup behave safely', async () => {
  const normalized = normalizeDevanagariDigits('४११००१');
  assert.equal(normalized, '411001');
  assert.equal(isValidIndianPin(normalized), true);
  assert.equal(isValidIndianPin('011001'), false);
  assert.equal(isValidIndianPin('41100'), false);

  assert.equal(offlinePostalLookupService.isAvailable(), false);
  assert.equal(await offlinePostalLookupService.lookup('411001'), null);
});

test('formatBusinessAddress skips empty optional fields and deduplicates adjacent names', () => {
  const formatted = formatBusinessAddress({
    shopOrStallNumber: '',
    streetOrLocality: 'MG Road',
    landmark: '',
    cityOrVillage: 'Pune',
    district: 'Pune',
    stateOrUt: 'Maharashtra',
    pinCode: '411001',
  });
  assert.equal(formatted, 'MG Road, Pune, Maharashtra - 411001');

  const withOptional = formatBusinessAddress({
    shopOrStallNumber: 'Shop 4',
    streetOrLocality: 'FC Road',
    landmark: 'Near Metro',
    cityOrVillage: 'Pune',
    district: 'Pune District',
    stateOrUt: 'Maharashtra',
    pinCode: '411004',
  });
  assert.equal(
    withOptional,
    'Shop 4, FC Road, Near Metro, Pune, Pune District, Maharashtra - 411004'
  );
});

test('parseIndianLocationSuggestion handles Indian addresses, outside India, and incomplete data', () => {
  const valid = parseIndianLocationSuggestion({
    isoCountryCode: 'IN',
    street: 'MG Road',
    city: 'Pune',
    district: 'Pune',
    region: 'Maharashtra',
    postalCode: '411001',
  });
  assert.equal(valid.isOutsideIndia, false);
  assert.equal(valid.addressPatch.stateOrUt, 'Maharashtra');
  assert.equal(valid.addressPatch.pinCode, '411001');

  const outside = parseIndianLocationSuggestion({
    isoCountryCode: 'US',
    city: 'Austin',
    region: 'Texas',
    postalCode: '78701',
  });
  assert.equal(outside.isOutsideIndia, true);

  const empty = parseIndianLocationSuggestion(null);
  assert.equal(empty.isOutsideIndia, false);
  assert.deepEqual(empty.addressPatch, {});
});

test('state search supports all 36 states/UTs and English, Hindi, Marathi aliases', () => {
  assert.equal(INDIAN_STATES_AND_UTS.length, 36);
  assert.equal(searchIndianStates('').length, 36);
  assert.ok(searchIndianStates('महाराष्ट्र').some((s) => s.code === 'MH'));
  assert.ok(searchIndianStates('दिल्ली').some((s) => s.code === 'DL'));
  assert.ok(searchIndianStates('Orissa').some((s) => s.code === 'OD'));
  assert.ok(searchIndianStates('Pondicherry').some((s) => s.code === 'PY'));
});

test('address validation allows mobile vendors without shop number and rejects missing required fields', () => {
  const validMobile = validateBusinessAddress({
    shopOrStallNumber: '',
    streetOrLocality: 'Station Road',
    landmark: '',
    cityOrVillage: 'Nashik',
    district: 'Nashik',
    stateOrUt: 'Maharashtra',
    pinCode: '422001',
  });
  assert.deepEqual(validMobile, {});

  const invalidPin = validateBusinessAddress({
    shopOrStallNumber: '',
    streetOrLocality: 'Station Road',
    landmark: '',
    cityOrVillage: 'Nashik',
    district: 'Nashik',
    stateOrUt: 'Maharashtra',
    pinCode: '022001',
  });
  assert.ok(invalidPin.pin);
});

test('Step 06 translations and screen contracts are complete across en, hi, mr', () => {
  for (const [code, dict] of [
    ['en', en],
    ['hi', hi],
    ['mr', mr],
  ]) {
    assert.ok(dict.businessAddress.headingShop.trim().length > 0, `${code} headingShop`);
    assert.ok(dict.businessAddress.useCurrentLocation.trim().length > 0, `${code} useCurrentLocation`);
    assert.ok(dict.businessAddress.selectStateTitle.trim().length > 0, `${code} selectStateTitle`);
    assert.ok(dict.profileReview.heading.trim().length > 0, `${code} profileReview.heading`);
    assert.ok(dict.profileReview.completeProfileCta.trim().length > 0, `${code} completeProfileCta`);
    assert.ok(dict.profileReview.completionTitle.includes('{name}'), `${code} completionTitle`);
  }

  const addrSrc = fs.readFileSync(
    path.join(ROOT, 'src/app/(onboarding)/business-address.tsx'),
    'utf8'
  );
  assert.match(addrSrc, /BusinessLocationIllustration/);
  assert.match(addrSrc, /StatePickerSheet/);
  assert.match(addrSrc, /requestForegroundPermissionsAsync/);
  assert.doesNotMatch(addrSrc, /emeraldBackdropWrap/);

  const revSrc = fs.readFileSync(
    path.join(ROOT, 'src/app/(onboarding)/profile-review.tsx'),
    'utf8'
  );
  assert.match(revSrc, /ProfileReviewSection/);
  assert.match(revSrc, /ProfileCompletionIllustration/);
  assert.match(revSrc, /submitProfile/);
  assert.doesNotMatch(revSrc, /emeraldBackdropWrap/);
});
