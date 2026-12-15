import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

const {
  computeAssessmentOverallStatus,
  generatePhotographyRequirements,
  getChecklistProgress,
} = require('../../.tmp-test/utils/premisesChecklist.js');
const {
  classifyLocationAccuracy,
  formatIstDateTime,
  isStaleLocationSample,
} = require('../../.tmp-test/utils/locationHelpers.js');
const { computeTargetResize } = require('../../.tmp-test/utils/imageResize.js');
const { createEmptyProfile } = require('../../.tmp-test/storage/migration.js');
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');

test('dynamic checklist personalises requirements without duplicates', () => {
  // Home kitchen: no commercial storefront
  const homeProfile = createEmptyProfile('9000000000', 'en');
  homeProfile.business.establishmentType = 'home_kitchen';
  homeProfile.categories.primaryCategory = 'home_kitchen';
  homeProfile.foodDetails.dietaryCategory = 'veg';
  const homeReqs = generatePhotographyRequirements(homeProfile, null);
  const homeIds = homeReqs.map((r) => r.id);
  assert.equal(homeIds.includes('SHOP_EXTERIOR'), false);
  assert.equal(homeIds.includes('PREPARATION_AREA'), true);
  assert.equal(new Set(homeIds).size, homeIds.length);

  // Non-veg restaurant with FSSAI registration and external kitchen
  const restProfile = createEmptyProfile('9000000000', 'en');
  restProfile.business.establishmentType = 'permanent_shop';
  restProfile.business.prepLocation = 'both';
  restProfile.business.serviceTypes = ['dine_in', 'home_delivery'];
  restProfile.categories.primaryCategory = 'restaurant';
  restProfile.categories.secondaryCategories = ['pani_puri_chaat'];
  restProfile.foodDetails.dietaryCategory = 'both';
  restProfile.foodDetails.foodTypes = ['chicken', 'chutneys_sauces', 'fried_food'];
  restProfile.foodDetails.practices = {
    handlesRawMeat: true,
    usesFryingOil: true,
    usesRefrigeration: true,
    preparesFreshChutneys: true,
  };

  const restReqs = generatePhotographyRequirements(restProfile, {
    registrationType: 'FSSAI_STATE',
  });
  const restIds = restReqs.map((r) => r.id);
  assert.equal(restIds.includes('SHOP_EXTERIOR'), true);
  assert.equal(restIds.includes('RAW_MEAT_STORAGE'), true);
  assert.equal(restIds.includes('SEPARATE_CHOPPING_BOARDS'), true);
  assert.equal(restIds.includes('FRYING_OIL_STORAGE'), true);
  assert.equal(restIds.includes('CHUTNEY_STORAGE'), true);
  assert.equal(restIds.includes('DELIVERY_PACKAGING'), true);
  assert.equal(restIds.includes('EXTERNAL_PREPARATION_KITCHEN'), true);
  assert.equal(restIds.includes('REGISTRATION_DISPLAY'), true);
  assert.equal(new Set(restIds).size, restIds.length);
});

test('location accuracy classification, stale detection, and IST formatting', () => {
  assert.equal(classifyLocationAccuracy(12), 'good');
  assert.equal(classifyLocationAccuracy(20), 'good');
  assert.equal(classifyLocationAccuracy(35), 'moderate');
  assert.equal(classifyLocationAccuracy(85), 'low');
  assert.equal(classifyLocationAccuracy(null), 'unknown');
  assert.equal(classifyLocationAccuracy(0), 'unknown');

  const now = 1_700_000_000_000;
  assert.equal(isStaleLocationSample(now - 30_000, now), false);
  assert.equal(isStaleLocationSample(now - 180_000, now), true);

  // 2026-12-15T13:12:00.000Z = 6:42 PM IST
  const ist = formatIstDateTime('2026-12-15T13:12:00.000Z');
  assert.equal(ist.dateText, '15 Dec 2026');
  assert.equal(ist.timeText, '6:42 PM IST');
});

test('image resize preserves aspect ratio and never enlarges smaller images', () => {
  assert.deepEqual(computeTargetResize(4000, 3000, 1920), { width: 1920 });
  assert.deepEqual(computeTargetResize(3000, 4000, 1920), { height: 1920 });
  assert.equal(computeTargetResize(1280, 960, 1920), null);
  assert.deepEqual(computeTargetResize(1920, 1080, 320), { width: 320 });
});

test('checklist progress and overall assessment status transitions', () => {
  const defs = [
    { id: 'SHOP_EXTERIOR', level: 'required', allowFacilityUnavailable: false, allowNotApplicable: false },
    { id: 'PREPARATION_AREA', level: 'required', allowFacilityUnavailable: false, allowNotApplicable: false },
  ];

  const emptyProgress = getChecklistProgress(defs, {}, []);
  assert.equal(emptyProgress.completed, 0);
  assert.equal(emptyProgress.remaining, 2);
  assert.equal(emptyProgress.nextIncompleteId, 'SHOP_EXTERIOR');
  assert.equal(computeAssessmentOverallStatus(emptyProgress), 'IN_PROGRESS');

  const partialProgress = getChecklistProgress(
    defs,
    {
      SHOP_EXTERIOR: {
        requirementId: 'SHOP_EXTERIOR',
        status: 'location_unavailable',
        photoId: 'p1',
        reasonText: '',
        updatedAt: '2026-12-15T13:00:00Z',
      },
    },
    []
  );
  assert.equal(partialProgress.completed, 1);
  assert.equal(partialProgress.remaining, 1);
  assert.equal(partialProgress.locationUnavailableCount, 1);
  assert.equal(partialProgress.nextIncompleteId, 'PREPARATION_AREA');
  assert.equal(computeAssessmentOverallStatus(partialProgress), 'EVIDENCE_INCOMPLETE');

  const doneProgress = getChecklistProgress(
    defs,
    {
      SHOP_EXTERIOR: {
        requirementId: 'SHOP_EXTERIOR',
        status: 'captured',
        photoId: 'p1',
        reasonText: '',
        updatedAt: '2026-12-15T13:00:00Z',
      },
      PREPARATION_AREA: {
        requirementId: 'PREPARATION_AREA',
        status: 'captured',
        photoId: 'p2',
        reasonText: '',
        updatedAt: '2026-12-15T13:01:00Z',
      },
    },
    [
      { id: 'p1', locationStatus: 'captured' },
      { id: 'p2', locationStatus: 'captured' },
    ]
  );
  assert.equal(doneProgress.remaining, 0);
  assert.equal(doneProgress.locationUnavailableCount, 0);
  assert.equal(computeAssessmentOverallStatus(doneProgress), 'READY_FOR_REVIEW');
});

test('Module 04 translations exist for all 22 categories across EN, HI, and MR', () => {
  const categoryIds = Object.keys(en.premises.categories);
  assert.equal(categoryIds.length, 22);
  for (const dict of [en, hi, mr]) {
    assert.ok(dict.premises.intro.title.length > 0);
    assert.ok(dict.premises.permissions.cameraTitle.length > 0);
    for (const id of categoryIds) {
      assert.ok(dict.premises.categories[id].title.length > 0);
      assert.equal(dict.premises.categories[id].tips.length, 3);
    }
  }
});
