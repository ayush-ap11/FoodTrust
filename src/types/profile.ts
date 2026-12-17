export type LanguageCode = 'en' | 'hi' | 'mr';

export type OwnerRole =
  | 'owner'
  | 'co_owner'
  | 'manager'
  | 'cook'
  | 'food_safety_supervisor'
  | 'other';

export type ExperienceRange =
  | 'lt_1'
  | '1_3'
  | '3_5'
  | '5_10'
  | 'gt_10';

export type YesNoUnsure = 'yes' | 'no' | 'unsure';

export type EstablishmentType =
  | 'permanent_shop'
  | 'temporary_stall'
  | 'mobile_cart'
  | 'food_truck'
  | 'home_kitchen'
  | 'commercial_kitchen';

export type PrepLocation = 'at_shop' | 'another_location' | 'both';

export type ServiceType =
  | 'dine_in'
  | 'takeaway'
  | 'home_delivery'
  | 'catering'
  | 'online_orders';

export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type BusinessCategoryId =
  | 'street_food_vendor'
  | 'pani_puri_chaat'
  | 'tea_coffee_stall'
  | 'juice_fruit_centre'
  | 'vada_pav_snacks'
  | 'restaurant'
  | 'dhaba'
  | 'bakery'
  | 'sweet_shop'
  | 'dairy_products'
  | 'tiffin_service'
  | 'cloud_kitchen'
  | 'home_kitchen'
  | 'food_truck'
  | 'catering_service'
  | 'canteen'
  | 'other';

export type DietaryCategory = 'veg' | 'non_veg' | 'both';

export type FoodTypeId =
  | 'fresh_vegetables'
  | 'cut_fruits'
  | 'milk_dairy'
  | 'meat'
  | 'chicken'
  | 'fish_seafood'
  | 'eggs'
  | 'fried_food'
  | 'cooked_rice'
  | 'chutneys_sauces'
  | 'bakery_products'
  | 'sweets'
  | 'beverages'
  | 'ice_drinks'
  | 'packaged_foods'
  | 'other';

export type PracticeQuestionKey =
  | 'preparesOnSite'
  | 'storesPreparedFood'
  | 'usesRefrigeration'
  | 'usesFryingOil'
  | 'usesIce'
  | 'handlesRawMeat'
  | 'preparesFreshChutneys';

export type TimePeriod = 'AM' | 'PM';

export interface Time12Hour {
  hour: number; // 1..12
  minute: number; // 0..59
  second?: number; // 0..59
  period: TimePeriod;
}

export type ScheduleMode = 'same_every_day' | 'different_by_day' | 'open_24_hours';

export type WorkingDaysPreset = 'all_days' | 'mon_fri' | 'mon_sat' | 'custom';

export interface DailySchedule {
  isOpen: boolean;
  is24Hours: boolean;
  openTime: Time12Hour;
  closeTime: Time12Hour;
}

export interface OperatingHours {
  scheduleMode: ScheduleMode;
  is24Hours: boolean;
  openTime: Time12Hour;
  closeTime: Time12Hour;
  dailySchedules: Record<DayOfWeek, DailySchedule>;
}

export interface OwnerProfile {
  fullName: string;
  mobileNumber: string;
  email: string;
  preferredLanguage: LanguageCode;
  isAdultConfirmed: boolean;
  role: OwnerRole | '';
  experience: ExperienceRange | '';
  foodSafetyTraining: YesNoUnsure | '';
  fostacCertified: YesNoUnsure | '';
}

export interface BusinessProfile {
  businessName: string;
  establishmentYear: string;
  establishmentType: EstablishmentType | '';
  foodHandlersCount: string;
  avgDailyCustomers: string;
  prepLocation: PrepLocation | '';
  operatingHours: OperatingHours;
  workingDays: DayOfWeek[];
  needsScheduleConfirmation?: boolean;
  serviceTypes: ServiceType[];
}

export interface BusinessCategoriesData {
  primaryCategory: BusinessCategoryId | '';
  secondaryCategories: BusinessCategoryId[];
  otherCategoryDescription: string;
}

export interface FoodDetailsData {
  dietaryCategory: DietaryCategory | '';
  foodTypes: FoodTypeId[];
  customFoodItems: string[];
  practices: Partial<Record<PracticeQuestionKey, boolean>>;
}

export interface BusinessAddressData {
  shopOrStallNumber: string;
  streetOrLocality: string;
  landmark: string;
  cityOrVillage: string;
  district: string;
  stateOrUt: string;
  pinCode: string;
}

export interface FoodTrustProfile {
  schemaVersion: number;
  id: string;
  createdAt: string;
  updatedAt: string;
  isCompleted: boolean;
  owner: OwnerProfile;
  business: BusinessProfile;
  categories: BusinessCategoriesData;
  foodDetails: FoodDetailsData;
  address: BusinessAddressData;
}

export type OnboardingStepKey =
  | 'owner-profile'
  | 'business-profile'
  | 'business-category'
  | 'food-details'
  | 'business-address'
  | 'profile-review';

export interface OnboardingDraft {
  schemaVersion: number;
  lastStep: OnboardingStepKey;
  ownerSubview?: 'contact' | 'work';
  businessSubview?: 'details' | 'schedule';
  updatedAt: string;
  profile: FoodTrustProfile;
  accuracyConfirmed: boolean;
}
