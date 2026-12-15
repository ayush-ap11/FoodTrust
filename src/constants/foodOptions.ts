import {
  DayOfWeek,
  DietaryCategory,
  EstablishmentType,
  ExperienceRange,
  FoodTypeId,
  OwnerRole,
  PracticeQuestionKey,
  PrepLocation,
  ServiceType,
  YesNoUnsure,
} from '@/types/profile';

export const OWNER_ROLES: OwnerRole[] = [
  'owner',
  'co_owner',
  'manager',
  'cook',
  'food_safety_supervisor',
  'other',
];

export const EXPERIENCE_RANGES: ExperienceRange[] = [
  'lt_1',
  '1_3',
  '3_5',
  '5_10',
  'gt_10',
];

export const YES_NO_UNSURE_OPTIONS: YesNoUnsure[] = ['yes', 'no', 'unsure'];

export const ESTABLISHMENT_TYPES: EstablishmentType[] = [
  'permanent_shop',
  'temporary_stall',
  'mobile_cart',
  'food_truck',
  'home_kitchen',
  'commercial_kitchen',
];

export const PREP_LOCATIONS: PrepLocation[] = [
  'at_shop',
  'another_location',
  'both',
];

export const SERVICE_TYPES: ServiceType[] = [
  'dine_in',
  'takeaway',
  'home_delivery',
  'catering',
  'online_orders',
];

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
  'sun',
];

export const DIETARY_CATEGORIES: DietaryCategory[] = ['veg', 'non_veg', 'both'];

export const FOOD_TYPES: FoodTypeId[] = [
  'fresh_vegetables',
  'cut_fruits',
  'milk_dairy',
  'meat',
  'chicken',
  'fish_seafood',
  'eggs',
  'fried_food',
  'cooked_rice',
  'chutneys_sauces',
  'bakery_products',
  'sweets',
  'beverages',
  'ice_drinks',
  'packaged_foods',
  'other',
];

export const NON_VEG_FOOD_TYPES: FoodTypeId[] = ['meat', 'chicken', 'fish_seafood', 'eggs'];

export const PRACTICE_QUESTIONS: PracticeQuestionKey[] = [
  'preparesOnSite',
  'storesPreparedFood',
  'usesRefrigeration',
  'usesFryingOil',
  'usesIce',
  'handlesRawMeat',
  'preparesFreshChutneys',
];
