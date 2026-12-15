import type {
  BusinessAddressData,
  BusinessCategoriesData,
  BusinessProfile,
  FoodDetailsData,
  OwnerProfile,
} from '../types/profile';
import { getRelevantPracticeQuestions } from './foodQuestions';
import { toMinutesFromMidnight } from './timeFormat';

export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function isValidIndianMobile(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return /^[6-9][0-9]{9}$/.test(digits);
}

export function isValidOtpFormat(otp: string): boolean {
  return /^[0-9]{6}$/.test(otp.trim());
}

export function isValidPersonName(name: string): boolean {
  const trimmed = normalizeText(name);
  if (trimmed.length < 2 || trimmed.length > 80) return false;
  return /\p{L}/u.test(trimmed);
}

export function isValidEmailOptional(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length === 0) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function isValidBusinessName(name: string): boolean {
  const trimmed = normalizeText(name);
  if (trimmed.length < 2 || trimmed.length > 100) return false;
  return /\p{L}|\p{N}/u.test(trimmed);
}

export function isValidEstablishmentYear(year: string, currentYear = new Date().getFullYear()): boolean {
  const trimmed = year.trim();
  if (!/^[0-9]{4}$/.test(trimmed)) return false;
  const num = Number(trimmed);
  return num >= 1900 && num <= currentYear;
}

export function isValidNonNegativeInt(raw: string, max = 100000): boolean {
  const trimmed = raw.trim();
  if (!/^[0-9]+$/.test(trimmed)) return false;
  const num = Number(trimmed);
  return Number.isInteger(num) && num >= 0 && num <= max;
}

export function isValidOperatingHours(
  hours: BusinessProfile['operatingHours'],
  workingDays: BusinessProfile['workingDays'] = []
): boolean {
  if (hours.scheduleMode === 'open_24_hours' || hours.is24Hours) {
    return true;
  }
  if (hours.scheduleMode === 'different_by_day') {
    const activeDays = workingDays.filter((day) => hours.dailySchedules[day]?.isOpen);
    if (activeDays.length === 0) return false;
    return activeDays.every((day) => {
      const ds = hours.dailySchedules[day];
      if (!ds) return false;
      if (ds.is24Hours) return true;
      return toMinutesFromMidnight(ds.openTime) !== toMinutesFromMidnight(ds.closeTime);
    });
  }
  return toMinutesFromMidnight(hours.openTime) !== toMinutesFromMidnight(hours.closeTime);
}

export function isValidIndianPin(pin: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pin.trim());
}

export function isValidPlaceText(value: string, minLen = 2, maxLen = 100): boolean {
  const trimmed = normalizeText(value);
  if (trimmed.length < minLen || trimmed.length > maxLen) return false;
  return /\p{L}/u.test(trimmed);
}

export type OwnerFieldErrorKey =
  | 'fullName'
  | 'email'
  | 'adultConfirm'
  | 'role'
  | 'experience'
  | 'training'
  | 'fostac';

export function validateOwnerProfile(owner: OwnerProfile): Partial<Record<OwnerFieldErrorKey, boolean>> {
  const errors: Partial<Record<OwnerFieldErrorKey, boolean>> = {};
  if (!isValidPersonName(owner.fullName)) errors.fullName = true;
  if (!isValidEmailOptional(owner.email)) errors.email = true;
  if (!owner.isAdultConfirmed) errors.adultConfirm = true;
  if (!owner.role) errors.role = true;
  if (!owner.experience) errors.experience = true;
  if (!owner.foodSafetyTraining) errors.training = true;
  if (!owner.fostacCertified) errors.fostac = true;
  return errors;
}

export type BusinessFieldErrorKey =
  | 'businessName'
  | 'establishmentYear'
  | 'establishmentType'
  | 'foodHandlers'
  | 'dailyCustomers'
  | 'prepLocation'
  | 'operatingHours'
  | 'workingDays'
  | 'serviceTypes';

export function validateBusinessProfile(
  business: BusinessProfile,
  currentYear = new Date().getFullYear()
): Partial<Record<BusinessFieldErrorKey, boolean>> {
  const errors: Partial<Record<BusinessFieldErrorKey, boolean>> = {};
  if (!isValidBusinessName(business.businessName)) errors.businessName = true;
  if (!isValidEstablishmentYear(business.establishmentYear, currentYear)) errors.establishmentYear = true;
  if (!business.establishmentType) errors.establishmentType = true;
  if (!isValidNonNegativeInt(business.foodHandlersCount, 10000)) errors.foodHandlers = true;
  if (!isValidNonNegativeInt(business.avgDailyCustomers, 500000)) errors.dailyCustomers = true;
  if (!business.prepLocation) errors.prepLocation = true;
  if (!isValidOperatingHours(business.operatingHours, business.workingDays)) {
    errors.operatingHours = true;
  }
  if (business.workingDays.length === 0) errors.workingDays = true;
  if (business.serviceTypes.length === 0) errors.serviceTypes = true;
  return errors;
}

export type CategoryFieldErrorKey = 'primaryCategory' | 'otherDescription';

export function validateBusinessCategories(
  categories: BusinessCategoriesData
): Partial<Record<CategoryFieldErrorKey, boolean>> {
  const errors: Partial<Record<CategoryFieldErrorKey, boolean>> = {};
  if (!categories.primaryCategory) {
    errors.primaryCategory = true;
  }
  const hasOther =
    categories.primaryCategory === 'other' || categories.secondaryCategories.includes('other');
  if (hasOther && !isValidPlaceText(categories.otherCategoryDescription, 2, 80)) {
    errors.otherDescription = true;
  }
  return errors;
}

export type FoodDetailsErrorKey = 'dietaryCategory' | 'foodTypes' | 'practices';

export function validateFoodDetails(
  foodDetails: FoodDetailsData,
  categories: BusinessCategoriesData
): Partial<Record<FoodDetailsErrorKey, boolean>> {
  const errors: Partial<Record<FoodDetailsErrorKey, boolean>> = {};
  if (!foodDetails.dietaryCategory) {
    errors.dietaryCategory = true;
  }
  if (foodDetails.foodTypes.length === 0 && foodDetails.customFoodItems.length === 0) {
    errors.foodTypes = true;
  }
  const relevant = getRelevantPracticeQuestions({
    dietaryCategory: foodDetails.dietaryCategory,
    foodTypes: foodDetails.foodTypes,
    primaryCategory: categories.primaryCategory,
  });
  const missingPractice = relevant.some((key) => typeof foodDetails.practices[key] !== 'boolean');
  if (missingPractice) {
    errors.practices = true;
  }
  return errors;
}

export type AddressFieldErrorKey = 'street' | 'city' | 'district' | 'state' | 'pin';

export function validateBusinessAddress(
  address: BusinessAddressData
): Partial<Record<AddressFieldErrorKey, boolean>> {
  const errors: Partial<Record<AddressFieldErrorKey, boolean>> = {};
  if (!isValidPlaceText(address.streetOrLocality, 2, 120)) errors.street = true;
  if (!isValidPlaceText(address.cityOrVillage, 2, 80)) errors.city = true;
  if (!isValidPlaceText(address.district, 2, 80)) errors.district = true;
  if (!address.stateOrUt.trim()) errors.state = true;
  if (!isValidIndianPin(address.pinCode)) errors.pin = true;
  return errors;
}
