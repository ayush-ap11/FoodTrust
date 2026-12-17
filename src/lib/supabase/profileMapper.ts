import type {
  DayOfWeek,
  FoodTrustProfile,
  Time12Hour,
} from '../../types/profile';

export const WEEKDAY_TO_NUMBER: Readonly<Record<DayOfWeek, number>> = {
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
  sun: 7,
};

const ORDERED_DAYS: readonly DayOfWeek[] = [
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
  'sun',
];

export interface FtProfileUpdatePayload {
  full_name: string | null;
  phone: string | null;
  email: string | null;
  locale: 'en' | 'hi' | 'mr';
  adult_confirmed: boolean;
  role_id: string | null;
  experience_id: string | null;
  training_status: string | null;
  fostac_status: string | null;
  is_completed: boolean;
}

export interface FtProfileInsertPayload extends FtProfileUpdatePayload {
  owner_id: string;
  local_id: string;
}

export interface FtBusinessUpdatePayload {
  name: string | null;
  establishment_type: string | null;
  established_year: number | null;
  handlers: number | null;
  customer_volume: { exact: number } | null;
  preparation_location: string | null;
  services: string[];
  address: Record<string, string>;
  pin: string | null;
  dietary_id: string | null;
  practices: Record<string, boolean>;
  schedule_mode: string | null;
  needs_schedule_confirmation: boolean;
  schedule_preferences: {
    is24Hours: boolean;
    openTime: Time12Hour;
    closeTime: Time12Hour;
    dailySchedules: FoodTrustProfile['business']['operatingHours']['dailySchedules'];
    workingDays: DayOfWeek[];
  };
  onboarding_step: string | null;
  onboarding_subview: string | null;
  accuracy_confirmed: boolean;
  completed_at: string | null;
}

export interface FtBusinessInsertPayload extends FtBusinessUpdatePayload {
  owner_id: string;
  profile_id: string;
  local_id: string;
}

export interface FtHourRowPayload {
  weekday: number;
  mode: 'closed' | 'open' | 'all_day';
  opens: string | null;
  closes: string | null;
}

export interface FtCategoryRowPayload {
  category_id: string;
  is_primary: boolean;
  custom_label: string | null;
}

export interface FtFoodRowPayload {
  food_id: string;
  custom_label: string;
}

function emptyToNull(value: string | undefined | null): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseOptionalInt(
  raw: string | undefined | null,
  min: number
): number | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[0-9]+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < min) return null;
  return num;
}

/**
 * Converts a 12-hour Time12Hour value into PostgreSQL `time` string (`HH:MM:00`).
 */
export function time12ToSqlTime(time: Time12Hour): string {
  const normalizedHour = time.hour % 12;
  const hour24 = time.period === 'PM' ? normalizedHour + 12 : normalizedHour;
  const hh = String(hour24).padStart(2, '0');
  const mm = String(Math.max(0, Math.min(59, time.minute))).padStart(2, '0');
  return `${hh}:${mm}:00`;
}

export function mapProfileToFtProfile(
  ownerId: string,
  profile: FoodTrustProfile
): {
  insertPayload: FtProfileInsertPayload;
  updatePayload: FtProfileUpdatePayload;
} {
  const locale: 'en' | 'hi' | 'mr' =
    profile.owner.preferredLanguage === 'hi' ||
    profile.owner.preferredLanguage === 'mr'
      ? profile.owner.preferredLanguage
      : 'en';

  const updatePayload: FtProfileUpdatePayload = {
    full_name: emptyToNull(profile.owner.fullName),
    phone: emptyToNull(profile.owner.mobileNumber),
    email: emptyToNull(profile.owner.email),
    locale,
    adult_confirmed: Boolean(profile.owner.isAdultConfirmed),
    role_id: emptyToNull(profile.owner.role),
    experience_id: emptyToNull(profile.owner.experience),
    training_status: emptyToNull(profile.owner.foodSafetyTraining),
    fostac_status: emptyToNull(profile.owner.fostacCertified),
    is_completed: Boolean(profile.isCompleted),
  };

  return {
    updatePayload,
    insertPayload: {
      owner_id: ownerId,
      local_id: profile.id,
      ...updatePayload,
    },
  };
}

export function mapProfileToFtBusiness(
  ownerId: string,
  cloudProfileId: string,
  profile: FoodTrustProfile
): {
  insertPayload: FtBusinessInsertPayload;
  updatePayload: FtBusinessUpdatePayload;
} {
  const rawPin = profile.address.pinCode.trim();
  const validPin = /^[1-9][0-9]{5}$/.test(rawPin) ? rawPin : null;
  const dailyCustomers = parseOptionalInt(profile.business.avgDailyCustomers, 0);

  const practices: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(profile.foodDetails.practices)) {
    if (typeof v === 'boolean') {
      practices[k] = v;
    }
  }

  const updatePayload: FtBusinessUpdatePayload = {
    name: emptyToNull(profile.business.businessName),
    establishment_type: emptyToNull(profile.business.establishmentType),
    established_year: parseOptionalInt(profile.business.establishmentYear, 1),
    handlers: parseOptionalInt(profile.business.foodHandlersCount, 0),
    customer_volume: dailyCustomers !== null ? { exact: dailyCustomers } : null,
    preparation_location: emptyToNull(profile.business.prepLocation),
    services: [...profile.business.serviceTypes],
    address: {
      shopOrStallNumber: profile.address.shopOrStallNumber.trim(),
      streetOrLocality: profile.address.streetOrLocality.trim(),
      landmark: profile.address.landmark.trim(),
      cityOrVillage: profile.address.cityOrVillage.trim(),
      district: profile.address.district.trim(),
      stateOrUt: profile.address.stateOrUt.trim(),
      pinCode: rawPin,
    },
    pin: validPin,
    dietary_id: emptyToNull(profile.foodDetails.dietaryCategory),
    practices,
    schedule_mode: profile.business.operatingHours.scheduleMode,
    needs_schedule_confirmation: Boolean(profile.business.needsScheduleConfirmation),
    schedule_preferences: {
      is24Hours: Boolean(profile.business.operatingHours.is24Hours),
      openTime: { ...profile.business.operatingHours.openTime },
      closeTime: { ...profile.business.operatingHours.closeTime },
      dailySchedules: profile.business.operatingHours.dailySchedules,
      workingDays: [...profile.business.workingDays],
    },
    onboarding_step: profile.isCompleted ? 'profile-review' : null,
    onboarding_subview: null,
    accuracy_confirmed: Boolean(profile.isCompleted),
    completed_at: profile.isCompleted ? profile.updatedAt : null,
  };

  return {
    updatePayload,
    insertPayload: {
      owner_id: ownerId,
      profile_id: cloudProfileId,
      local_id: profile.id,
      ...updatePayload,
    },
  };
}

/**
 * Converts FoodTrust operatingHours + workingDays into 7 ft_hours rows (Monday=1..Sunday=7).
 */
export function mapOperatingHoursToFtHours(
  profile: FoodTrustProfile
): FtHourRowPayload[] {
  const { operatingHours, workingDays } = profile.business;
  const workingSet = new Set<DayOfWeek>(workingDays);

  return ORDERED_DAYS.map((day) => {
    const weekday = WEEKDAY_TO_NUMBER[day];
    if (!workingSet.has(day)) {
      return { weekday, mode: 'closed', opens: null, closes: null };
    }

    if (operatingHours.scheduleMode === 'open_24_hours' || operatingHours.is24Hours) {
      return { weekday, mode: 'all_day', opens: null, closes: null };
    }

    if (operatingHours.scheduleMode === 'different_by_day') {
      const ds = operatingHours.dailySchedules[day];
      if (!ds || !ds.isOpen) {
        return { weekday, mode: 'closed', opens: null, closes: null };
      }
      if (ds.is24Hours) {
        return { weekday, mode: 'all_day', opens: null, closes: null };
      }
      const opens = time12ToSqlTime(ds.openTime);
      const closes = time12ToSqlTime(ds.closeTime);
      if (opens === closes) {
        return { weekday, mode: 'all_day', opens: null, closes: null };
      }
      return { weekday, mode: 'open', opens, closes };
    }

    const opens = time12ToSqlTime(operatingHours.openTime);
    const closes = time12ToSqlTime(operatingHours.closeTime);
    if (opens === closes) {
      return { weekday, mode: 'all_day', opens: null, closes: null };
    }
    return { weekday, mode: 'open', opens, closes };
  });
}

export function mapCategoriesToFtCategories(
  profile: FoodTrustProfile
): FtCategoryRowPayload[] {
  const { primaryCategory, secondaryCategories, otherCategoryDescription } =
    profile.categories;
  const rows: FtCategoryRowPayload[] = [];
  const seen = new Set<string>();
  const otherDesc = emptyToNull(otherCategoryDescription);

  if (primaryCategory) {
    seen.add(primaryCategory);
    rows.push({
      category_id: primaryCategory,
      is_primary: true,
      custom_label: primaryCategory === 'other' ? otherDesc : null,
    });
  }

  for (const catId of secondaryCategories) {
    if (!catId || seen.has(catId)) continue;
    seen.add(catId);
    rows.push({
      category_id: catId,
      is_primary: false,
      custom_label: catId === 'other' ? otherDesc : null,
    });
  }

  return rows;
}

export function mapFoodsToFtFoods(
  profile: FoodTrustProfile
): FtFoodRowPayload[] {
  const rows: FtFoodRowPayload[] = [];
  const seen = new Set<string>();

  for (const foodId of profile.foodDetails.foodTypes) {
    if (!foodId) continue;
    const key = `${foodId}::`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ food_id: foodId, custom_label: '' });
  }

  for (const rawCustom of profile.foodDetails.customFoodItems) {
    const label = rawCustom.trim();
    if (!label) continue;
    const key = `other::${label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ food_id: 'other', custom_label: label });
  }

  return rows;
}
