import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');
const { BUSINESS_CATEGORIES } = require('../../.tmp-test/constants/categories.js');
const { FOOD_TYPES } = require('../../.tmp-test/constants/foodOptions.js');
const {
  CATEGORY_SEARCH_ALIASES,
  filterBusinessCategories,
  normalizeSearchText,
} = require('../../.tmp-test/constants/categorySearch.js');
const {
  getRelevantPracticeQuestions,
  getSuggestedFoodTypes,
} = require('../../.tmp-test/utils/foodQuestions.js');
const {
  validateBusinessCategories,
  validateFoodDetails,
} = require('../../.tmp-test/utils/validation.js');

const ROOT = path.resolve(import.meta.dirname, '..', '..');

test('offline category search matches English, Hindi, Marathi, and Indian aliases', () => {
  const chaiEn = filterBusinessCategories(BUSINESS_CATEGORIES, 'chai', en.businessCategory.items);
  assert.ok(chaiEn.some((c) => c.id === 'tea_coffee_stall'));

  const chaiMr = filterBusinessCategories(BUSINESS_CATEGORIES, 'चहा', mr.businessCategory.items);
  assert.ok(chaiMr.some((c) => c.id === 'tea_coffee_stall'));

  const golgappa = filterBusinessCategories(BUSINESS_CATEGORIES, 'golgappa', en.businessCategory.items);
  assert.ok(golgappa.some((c) => c.id === 'pani_puri_chaat'));

  const vadapav = filterBusinessCategories(BUSINESS_CATEGORIES, 'वडापाव', mr.businessCategory.items);
  assert.ok(vadapav.some((c) => c.id === 'vada_pav_snacks'));

  const empty = filterBusinessCategories(BUSINESS_CATEGORIES, '   ', en.businessCategory.items);
  assert.equal(empty.length, BUSINESS_CATEGORIES.length);

  const none = filterBusinessCategories(BUSINESS_CATEGORIES, 'zzzzunknown', en.businessCategory.items);
  assert.equal(none.length, 0);

  assert.equal(normalizeSearchText('  Vada   Pav '), 'vada pav');
});

test('all 17 business categories and 16 food categories have dedicated SVG mappings and fallbacks', () => {
  const bizRegistry = fs.readFileSync(
    path.join(ROOT, 'src/constants/businessCategoryAssets.tsx'),
    'utf8'
  );
  const bizSvgs = fs.readFileSync(
    path.join(ROOT, 'src/components/illustrations/BusinessCategorySvgs.tsx'),
    'utf8'
  );
  for (const meta of BUSINESS_CATEGORIES) {
    assert.ok(bizRegistry.includes(`${meta.id}:`), `Missing business asset map for ${meta.id}`);
    assert.ok(bizSvgs.includes(`case '${meta.id}':`) || meta.id === 'other', `Missing SVG for ${meta.id}`);
    assert.ok(CATEGORY_SEARCH_ALIASES[meta.id]?.length > 0, `Missing aliases for ${meta.id}`);
  }

  const foodRegistry = fs.readFileSync(
    path.join(ROOT, 'src/constants/foodCategoryAssets.tsx'),
    'utf8'
  );
  const foodSvgs = fs.readFileSync(
    path.join(ROOT, 'src/components/illustrations/FoodCategorySvgs.tsx'),
    'utf8'
  );
  for (const foodId of FOOD_TYPES) {
    assert.ok(foodRegistry.includes(`${foodId}:`), `Missing food asset map for ${foodId}`);
    assert.ok(foodSvgs.includes(`case '${foodId}':`) || foodId === 'other', `Missing food SVG for ${foodId}`);
  }
});

test('intelligent food suggestions and conditional practice questions react to business and dietary choices', () => {
  const teaSuggested = getSuggestedFoodTypes('tea_coffee_stall', [], 'veg');
  assert.ok(teaSuggested.includes('beverages'));
  assert.ok(teaSuggested.includes('milk_dairy'));

  const bakeryVeg = getSuggestedFoodTypes('bakery', [], 'veg');
  assert.equal(bakeryVeg.includes('eggs'), false);

  const bakeryBoth = getSuggestedFoodTypes('bakery', [], 'both');
  assert.equal(bakeryBoth.includes('eggs'), true);

  const questionsVeg = getRelevantPracticeQuestions({
    dietaryCategory: 'veg',
    foodTypes: ['fried_food', 'chutneys_sauces'],
    primaryCategory: 'vada_pav_snacks',
  });
  assert.ok(questionsVeg.includes('usesFryingOil'));
  assert.ok(questionsVeg.includes('preparesFreshChutneys'));
  assert.equal(questionsVeg.includes('handlesRawMeat'), false);
});

test('category and food validation enforce required selections while preserving custom items', () => {
  const missingPrimary = validateBusinessCategories({
    primaryCategory: '',
    secondaryCategories: [],
    otherCategoryDescription: '',
  });
  assert.ok(missingPrimary.primaryCategory);

  const otherWithoutName = validateBusinessCategories({
    primaryCategory: 'other',
    secondaryCategories: [],
    otherCategoryDescription: '  ',
  });
  assert.ok(otherWithoutName.otherDescription);

  const validFood = validateFoodDetails(
    {
      dietaryCategory: 'veg',
      foodTypes: ['beverages'],
      customFoodItems: ['Masala Chai'],
      practices: {
        preparesOnSite: true,
        storesPreparedFood: false,
        usesRefrigeration: true,
        usesIce: false,
      },
    },
    {
      primaryCategory: 'tea_coffee_stall',
      secondaryCategories: [],
      otherCategoryDescription: '',
    }
  );
  assert.deepEqual(validFood, {});
});

test('Step 05 translations are complete across en, hi, mr', () => {
  for (const [code, dict] of [
    ['en', en],
    ['hi', hi],
    ['mr', mr],
  ]) {
    assert.ok(dict.businessCategory.heading.trim().length > 0, `${code} businessCategory.heading`);
    assert.ok(dict.businessCategory.searchPlaceholder.trim().length > 0, `${code} searchPlaceholder`);
    assert.ok(dict.businessCategory.addAnotherCta.trim().length > 0, `${code} addAnotherCta`);
    assert.ok(dict.foodDetails.heading.trim().length > 0, `${code} foodDetails.heading`);
    assert.ok(dict.foodDetails.selectedCount.includes('{count}'), `${code} selectedCount`);
    assert.ok(dict.foodDetails.vegConflictWarning.trim().length > 0, `${code} vegConflictWarning`);
  }
});
