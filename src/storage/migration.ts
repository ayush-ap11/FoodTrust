import { createDefaultDailySchedules } from '../utils/timeFormat';
import { CURRENT_SCHEMA_VERSION } from './keys';
import type {
  FoodTrustProfile,
  LanguageCode,
  OnboardingDraft,
} from '../types/profile';

export interface LegacyV1Profile {
  owner: string;
  shop: string;
  food: string;
  city: string;
  pin: string;
}

export function isLegacyV1Profile(value: unknown): value is LegacyV1Profile {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.owner === 'string' &&
    typeof candidate.shop === 'string' &&
    typeof candidate.food === 'string' &&
    typeof candidate.city === 'string' &&
    typeof candidate.pin === 'string'
  );
}

export function createEmptyProfile(
  mobileNumber = '',
  language: LanguageCode = 'en'
): FoodTrustProfile {
  const now = new Date().toISOString();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: `ft_${Date.now()}`,
    createdAt: now,
    updatedAt: now,
    isCompleted: false,
    owner: {
      fullName: '',
      mobileNumber,
      email: '',
      preferredLanguage: language,
      isAdultConfirmed: false,
      role: '',
      experience: '',
      foodSafetyTraining: '',
      fostacCertified: '',
    },
    business: {
      businessName: '',
      establishmentYear: '',
      establishmentType: '',
      foodHandlersCount: '',
      avgDailyCustomers: '',
      prepLocation: '',
      operatingHours: {
        scheduleMode: 'same_every_day',
        is24Hours: false,
        openTime: { hour: 9, minute: 0, period: 'AM' },
        closeTime: { hour: 9, minute: 0, period: 'PM' },
        dailySchedules: createDefaultDailySchedules(
          { hour: 9, minute: 0, period: 'AM' },
          { hour: 9, minute: 0, period: 'PM' },
          ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
          false
        ),
      },
      workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
      needsScheduleConfirmation: false,
      serviceTypes: [],
    },
    categories: {
      primaryCategory: '',
      secondaryCategories: [],
      otherCategoryDescription: '',
    },
    foodDetails: {
      dietaryCategory: '',
      foodTypes: [],
      customFoodItems: [],
      practices: {},
    },
    address: {
      shopOrStallNumber: '',
      streetOrLocality: '',
      landmark: '',
      cityOrVillage: '',
      district: '',
      stateOrUt: '',
      pinCode: '',
    },
  };
}

/**
 * Safely migrates a legacy v1 SecureStore profile into a v2 OnboardingDraft
 * so existing user data is preserved without loss, while prompting completion
 * of the new Module 02 fields.
 */
export function migrateLegacyV1ToDraft(
  legacy: LegacyV1Profile,
  mobileNumber = '',
  language: LanguageCode = 'en'
): OnboardingDraft {
  const base = createEmptyProfile(mobileNumber, language);
  const customFoods = legacy.food
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  base.owner.fullName = legacy.owner.trim();
  base.business.businessName = legacy.shop.trim();
  // Legacy v1 never collected working days; prompt user to confirm instead of inventing a schedule
  base.business.workingDays = [];
  base.business.needsScheduleConfirmation = true;
  base.foodDetails.customFoodItems = customFoods;
  base.address.cityOrVillage = legacy.city.trim();
  base.address.pinCode = legacy.pin.trim();

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    lastStep: 'owner-profile',
    updatedAt: new Date().toISOString(),
    profile: base,
    accuracyConfirmed: false,
  };
}

/**
 * Validates and repairs a parsed v2 FoodTrustProfile against schema corruption.
 */
export function sanitizeProfile(
  raw: unknown,
  fallbackLanguage: LanguageCode = 'en'
): FoodTrustProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<FoodTrustProfile>;
  if (!obj.owner || !obj.business || !obj.categories || !obj.foodDetails || !obj.address) {
    return null;
  }

  const base = createEmptyProfile(obj.owner.mobileNumber ?? '', fallbackLanguage);
  const rawWorkingDays = Array.isArray(obj.business.workingDays)
    ? obj.business.workingDays
    : base.business.workingDays;
  const rawHours = obj.business.operatingHours;
  const openTime = rawHours?.openTime ?? base.business.operatingHours.openTime;
  const closeTime = rawHours?.closeTime ?? base.business.operatingHours.closeTime;
  const is24Hours = Boolean(rawHours?.is24Hours);
  const scheduleMode =
    rawHours?.scheduleMode ?? (is24Hours ? 'open_24_hours' : 'same_every_day');
  const dailySchedules =
    rawHours?.dailySchedules ??
    createDefaultDailySchedules(openTime, closeTime, rawWorkingDays, is24Hours);

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: typeof obj.id === 'string' && obj.id ? obj.id : base.id,
    createdAt: typeof obj.createdAt === 'string' && obj.createdAt ? obj.createdAt : base.createdAt,
    updatedAt: typeof obj.updatedAt === 'string' && obj.updatedAt ? obj.updatedAt : base.updatedAt,
    isCompleted: Boolean(obj.isCompleted),
    owner: { ...base.owner, ...obj.owner },
    business: {
      ...base.business,
      ...obj.business,
      operatingHours: {
        scheduleMode,
        is24Hours,
        openTime,
        closeTime,
        dailySchedules,
      },
      workingDays: rawWorkingDays,
      serviceTypes: Array.isArray(obj.business.serviceTypes)
        ? obj.business.serviceTypes
        : base.business.serviceTypes,
    },
    categories: {
      ...base.categories,
      ...obj.categories,
      secondaryCategories: Array.isArray(obj.categories.secondaryCategories)
        ? obj.categories.secondaryCategories
        : [],
    },
    foodDetails: {
      ...base.foodDetails,
      ...obj.foodDetails,
      foodTypes: Array.isArray(obj.foodDetails.foodTypes) ? obj.foodDetails.foodTypes : [],
      customFoodItems: Array.isArray(obj.foodDetails.customFoodItems)
        ? obj.foodDetails.customFoodItems
        : [],
      practices:
        obj.foodDetails.practices && typeof obj.foodDetails.practices === 'object'
          ? obj.foodDetails.practices
          : {},
    },
    address: { ...base.address, ...obj.address },
  };
}
