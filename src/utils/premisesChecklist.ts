import { isFssaiRegistrationType } from '../constants/regulatory';
import type { FoodTrustProfile } from '../types/profile';
import type {
  AssessmentOverallStatus,
  PhotoCategoryId,
  PhotoEvidence,
  PhotoRequirementDefinition,
  RequirementState,
} from '../types/premises';
import type { RegistrationRecord } from '../types/registration';

export const PREMISES_REQUIREMENT_CONFIG_VERSION = '2026.12-b143';

export const MANDATORY_PHOTO_IDS: readonly PhotoCategoryId[] = [
  'SHOP_EXTERIOR',
  'PREPARATION_AREA',
  'FOOD_STORAGE',
  'COOKING_UTENSILS',
  'WATER_SOURCE',
] as const;

export const OPTIONAL_PHOTO_IDS: readonly PhotoCategoryId[] = [
  'COOKING_EQUIPMENT',
  'HANDWASHING_AREA',
  'REFRIGERATOR',
  'SERVING_COUNTER',
  'WASTE_DISPOSAL',
  'CLEANING_SUPPLIES',
  'REGISTRATION_DISPLAY',
  'RAW_MEAT_STORAGE',
  'SEPARATE_CHOPPING_BOARDS',
  'FRYING_OIL_STORAGE',
  'ICE_STORAGE',
  'MILK_DAIRY_STORAGE',
  'CUT_FRUITS_VEGETABLES',
  'CHUTNEY_STORAGE',
  'DELIVERY_PACKAGING',
  'FOOD_TRANSPORT_CONTAINERS',
  'EXTERNAL_PREPARATION_KITCHEN',
] as const;

/**
 * Generates deduplicated, personalised photography requirements from the saved
 * business profile and registration state.
 * B14.3 80/20 simplification: at most 5 mandatory photographs; all remaining
 * applicable photographs are optional supporting evidence.
 */
export function generatePhotographyRequirements(
  profile: FoodTrustProfile | null | undefined,
  registration?: RegistrationRecord | null
): PhotoRequirementDefinition[] {
  if (!profile) return [];

  const defs = new Map<PhotoCategoryId, PhotoRequirementDefinition>();
  const add = (
    id: PhotoCategoryId,
    level: 'required' | 'conditional' = 'conditional',
    allowFacilityUnavailable = true,
    allowNotApplicable = false
  ) => {
    if (!defs.has(id)) {
      defs.set(id, { id, level, allowFacilityUnavailable, allowNotApplicable });
    }
  };

  const primary = profile.categories.primaryCategory;
  const secondary = profile.categories.secondaryCategories;
  const allCats = new Set([primary, ...secondary]);
  const estType = profile.business.establishmentType;
  const prepLoc = profile.business.prepLocation;
  const services = profile.business.serviceTypes;
  const foods = profile.foodDetails.foodTypes;
  const practices = profile.foodDetails.practices;
  const dietary = profile.foodDetails.dietaryCategory;

  const isHomeKitchen = estType === 'home_kitchen' || primary === 'home_kitchen';
  const isPackagedShop =
    primary === 'dairy_products' &&
    !allCats.has('restaurant') &&
    !allCats.has('street_food_vendor') &&
    !allCats.has('vada_pav_snacks') &&
    !allCats.has('tea_coffee_stall');

  // ── 5 Mandatory Photographs (80/20 core) ──────────────────────────────────
  // A. Shop or stall exterior (omitted for home kitchens without a commercial storefront)
  if (!isHomeKitchen) {
    add('SHOP_EXTERIOR', 'required', false, false);
  }

  // B. Food preparation area
  add('PREPARATION_AREA', 'required', false, isPackagedShop);

  // C. Food storage area
  add('FOOD_STORAGE', 'required', true, false);

  // D. Utensils and equipment
  add('COOKING_UTENSILS', 'required', isPackagedShop, isPackagedShop);

  // E. Water and washing area
  add('WATER_SOURCE', 'required', true, false);

  // ── Optional Supporting Photographs ───────────────────────────────────────
  add('COOKING_EQUIPMENT', 'conditional', true, primary === 'juice_fruit_centre');
  add('HANDWASHING_AREA', 'conditional', true, false);

  const handlesPerishables =
    foods.includes('milk_dairy') ||
    foods.includes('meat') ||
    foods.includes('chicken') ||
    foods.includes('fish_seafood') ||
    foods.includes('cut_fruits') ||
    foods.includes('ice_drinks') ||
    allCats.has('restaurant') ||
    allCats.has('bakery') ||
    allCats.has('dairy_products') ||
    allCats.has('juice_fruit_centre');

  if (practices.usesRefrigeration === true || handlesPerishables) {
    add('REFRIGERATOR', 'conditional', true, false);
  }

  const isCloudKitchen = estType === 'commercial_kitchen' && primary === 'cloud_kitchen';
  if (!isCloudKitchen && !isHomeKitchen) {
    add('SERVING_COUNTER', 'conditional', true, false);
  }

  add('WASTE_DISPOSAL', 'conditional', true, false);
  add('CLEANING_SUPPLIES', 'conditional', true, false);

  if (
    registration &&
    (isFssaiRegistrationType(registration.registrationType) ||
      registration.registrationType === 'STREET_VENDOR')
  ) {
    add('REGISTRATION_DISPLAY', 'conditional', true, true);
  }

  const hasRawNonVeg =
    dietary === 'non_veg' ||
    dietary === 'both' ||
    practices.handlesRawMeat === true ||
    foods.includes('meat') ||
    foods.includes('chicken') ||
    foods.includes('fish_seafood');

  if (hasRawNonVeg) {
    add('RAW_MEAT_STORAGE', 'conditional', true, false);
    add('SEPARATE_CHOPPING_BOARDS', 'conditional', true, false);
  }

  if (practices.usesFryingOil === true || foods.includes('fried_food')) {
    add('FRYING_OIL_STORAGE', 'conditional', true, false);
  }

  if (practices.usesIce === true || foods.includes('ice_drinks')) {
    add('ICE_STORAGE', 'conditional', true, false);
  }

  if (
    foods.includes('milk_dairy') ||
    allCats.has('tea_coffee_stall') ||
    allCats.has('dairy_products') ||
    allCats.has('sweet_shop')
  ) {
    add('MILK_DAIRY_STORAGE', 'conditional', true, false);
  }

  if (
    foods.includes('cut_fruits') ||
    foods.includes('fresh_vegetables') ||
    allCats.has('juice_fruit_centre')
  ) {
    add('CUT_FRUITS_VEGETABLES', 'conditional', true, false);
  }

  if (
    practices.preparesFreshChutneys === true ||
    foods.includes('chutneys_sauces') ||
    allCats.has('pani_puri_chaat') ||
    allCats.has('street_food_vendor') ||
    allCats.has('vada_pav_snacks')
  ) {
    add('CHUTNEY_STORAGE', 'conditional', true, false);
  }

  if (
    services.includes('home_delivery') ||
    services.includes('online_orders') ||
    services.includes('takeaway') ||
    allCats.has('cloud_kitchen') ||
    allCats.has('tiffin_service')
  ) {
    add('DELIVERY_PACKAGING', 'conditional', true, true);
  }

  if (
    services.includes('catering') ||
    services.includes('home_delivery') ||
    allCats.has('tiffin_service') ||
    allCats.has('catering_service')
  ) {
    add('FOOD_TRANSPORT_CONTAINERS', 'conditional', true, true);
  }

  if (prepLoc === 'another_location' || prepLoc === 'both') {
    add('EXTERNAL_PREPARATION_KITCHEN', 'conditional', true, false);
  }

  return Array.from(defs.values());
}

export interface ChecklistProgressSummary {
  total: number;
  completed: number;
  remaining: number;
  capturedCount: number;
  locationUnavailableCount: number;
  facilityUnavailableCount: number;
  notApplicableCount: number;
  nextIncompleteId: PhotoCategoryId | null;
  optionalTotal: number;
  optionalCompleted: number;
  optionalCapturedCount: number;
}

function isPhotoRecordAvailable(
  photo: PhotoEvidence | undefined,
  hasPhotosList: boolean,
  availablePhotoIds?: ReadonlySet<string>
): boolean {
  if (availablePhotoIds) {
    return Boolean(
      photo &&
        photo.localFileReference &&
        photo.localFileReference.trim().length > 0 &&
        availablePhotoIds.has(photo.id)
    );
  }
  if (hasPhotosList) {
    return Boolean(photo && photo.localFileReference !== '');
  }
  return true;
}

export function getChecklistProgress(
  definitions: PhotoRequirementDefinition[],
  states: Record<string, RequirementState>,
  photos: PhotoEvidence[] = [],
  availablePhotoIds?: ReadonlySet<string>
): ChecklistProgressSummary {
  const requiredDefs = definitions.filter((def) => def.level === 'required');
  const optionalDefs = definitions.filter((def) => def.level !== 'required');

  let completed = 0;
  let capturedCount = 0;
  let locationUnavailableCount = 0;
  let facilityUnavailableCount = 0;
  let notApplicableCount = 0;
  let nextIncompleteId: PhotoCategoryId | null = null;

  let optionalCompleted = 0;
  let optionalCapturedCount = 0;

  const hasPhotosList = photos.length > 0;
  const photoMap = new Map(photos.map((p) => [p.id, p]));

  for (const def of requiredDefs) {
    const st = states[def.id];
    const status = st?.status ?? 'not_started';

    if (status === 'captured' || status === 'location_unavailable') {
      const photo = st?.photoId ? photoMap.get(st.photoId) : undefined;
      if (!isPhotoRecordAvailable(photo, hasPhotosList, availablePhotoIds)) {
        if (nextIncompleteId === null) nextIncompleteId = def.id;
        continue;
      }
      completed++;
      capturedCount++;
      if (status === 'location_unavailable' || photo?.locationStatus !== 'captured') {
        locationUnavailableCount++;
      }
    } else if (status === 'facility_unavailable') {
      completed++;
      facilityUnavailableCount++;
    } else if (status === 'not_applicable') {
      completed++;
      notApplicableCount++;
    } else if (nextIncompleteId === null) {
      nextIncompleteId = def.id;
    }
  }

  for (const def of optionalDefs) {
    const st = states[def.id];
    const status = st?.status ?? 'not_started';
    if (status === 'captured' || status === 'location_unavailable') {
      const photo = st?.photoId ? photoMap.get(st.photoId) : undefined;
      if (isPhotoRecordAvailable(photo, hasPhotosList, availablePhotoIds)) {
        optionalCompleted++;
        optionalCapturedCount++;
      }
    } else if (status === 'facility_unavailable' || status === 'not_applicable') {
      optionalCompleted++;
    }
  }

  return {
    total: requiredDefs.length,
    completed,
    remaining: Math.max(0, requiredDefs.length - completed),
    capturedCount,
    locationUnavailableCount,
    facilityUnavailableCount,
    notApplicableCount,
    nextIncompleteId,
    optionalTotal: optionalDefs.length,
    optionalCompleted,
    optionalCapturedCount,
  };
}

export function computeAssessmentOverallStatus(
  progress: ChecklistProgressSummary
): AssessmentOverallStatus {
  if (progress.total > 0 && progress.remaining === 0) {
    return 'READY_FOR_REVIEW';
  }
  if (progress.completed > 0 || progress.optionalCompleted > 0) {
    return 'EVIDENCE_INCOMPLETE';
  }
  return 'IN_PROGRESS';
}
