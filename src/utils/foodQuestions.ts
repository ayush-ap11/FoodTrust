import { BUSINESS_CATEGORIES } from '../constants/categories';
import { NON_VEG_FOOD_TYPES } from '../constants/foodOptions';
import type {
  BusinessCategoryId,
  DietaryCategory,
  FoodTypeId,
  PracticeQuestionKey,
} from '../types/profile';

/**
 * Computes suggested food types based on primary and secondary categories.
 */
export function getSuggestedFoodTypes(
  primaryCategory: BusinessCategoryId | '',
  secondaryCategories: BusinessCategoryId[],
  dietaryCategory: DietaryCategory | ''
): FoodTypeId[] {
  const selected = new Set<BusinessCategoryId>();
  if (primaryCategory) selected.add(primaryCategory);
  for (const cat of secondaryCategories) {
    selected.add(cat);
  }

  const suggestions = new Set<FoodTypeId>();
  for (const meta of BUSINESS_CATEGORIES) {
    if (selected.has(meta.id)) {
      for (const food of meta.suggestedFoodTypes) {
        if (dietaryCategory === 'veg' && NON_VEG_FOOD_TYPES.includes(food)) {
          continue;
        }
        suggestions.add(food);
      }
    }
  }

  return Array.from(suggestions);
}

/**
 * Filters available food types based on dietary category.
 */
export function getAvailableFoodTypes(
  allTypes: FoodTypeId[],
  dietaryCategory: DietaryCategory | ''
): FoodTypeId[] {
  if (dietaryCategory === 'veg') {
    return allTypes.filter((t) => !NON_VEG_FOOD_TYPES.includes(t));
  }
  return allTypes;
}

/**
 * Returns the list of relevant practice questions using conditional logic
 * to avoid asking irrelevant questions.
 */
export function getRelevantPracticeQuestions(params: {
  dietaryCategory: DietaryCategory | '';
  foodTypes: FoodTypeId[];
  primaryCategory: BusinessCategoryId | '';
}): PracticeQuestionKey[] {
  const { dietaryCategory, foodTypes, primaryCategory } = params;
  const questions: PracticeQuestionKey[] = [
    'preparesOnSite',
    'storesPreparedFood',
    'usesRefrigeration',
  ];

  const fryingCategories: BusinessCategoryId[] = [
    'street_food_vendor',
    'pani_puri_chaat',
    'vada_pav_snacks',
    'restaurant',
    'dhaba',
    'sweet_shop',
    'food_truck',
    'catering_service',
    'canteen',
    'cloud_kitchen',
  ];
  if (
    foodTypes.includes('fried_food') ||
    (primaryCategory !== '' && fryingCategories.includes(primaryCategory))
  ) {
    questions.push('usesFryingOil');
  }

  const iceCategories: BusinessCategoryId[] = [
    'juice_fruit_centre',
    'pani_puri_chaat',
    'tea_coffee_stall',
    'restaurant',
    'catering_service',
  ];
  if (
    foodTypes.includes('ice_drinks') ||
    foodTypes.includes('beverages') ||
    foodTypes.includes('cut_fruits') ||
    (primaryCategory !== '' && iceCategories.includes(primaryCategory))
  ) {
    questions.push('usesIce');
  }

  const hasRawNonVegFood =
    foodTypes.includes('meat') ||
    foodTypes.includes('chicken') ||
    foodTypes.includes('fish_seafood');
  if (dietaryCategory === 'non_veg' || dietaryCategory === 'both' || hasRawNonVegFood) {
    questions.push('handlesRawMeat');
  }

  const chutneyCategories: BusinessCategoryId[] = [
    'street_food_vendor',
    'pani_puri_chaat',
    'vada_pav_snacks',
    'restaurant',
    'dhaba',
    'tiffin_service',
    'canteen',
    'catering_service',
  ];
  if (
    foodTypes.includes('chutneys_sauces') ||
    (primaryCategory !== '' && chutneyCategories.includes(primaryCategory))
  ) {
    questions.push('preparesFreshChutneys');
  }

  return questions;
}
