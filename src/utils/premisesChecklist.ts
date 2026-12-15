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

/**
 * Generates deduplicated, personalised photography requirements from the saved
 * business profile and registration state.
 */
export function generatePhotographyRequirements(
  profile: FoodTrustProfile | null | undefined,
  registration?: RegistrationRecord | null
): PhotoRequirementDefinition[] {
  if (!profile) return [];

  const defs = new Map<PhotoCategoryId, PhotoRequirementDefinition>();
  const add = (
    id: PhotoCategoryId,
    level: 'required' | 'conditional' = 'required',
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
  const isCloudKitchen = estType === 'commercial_kitchen' && primary === 'cloud_kitchen';

  // 1. Exterior (skip commercial storefront requirement for home kitchens)
  if (!isHomeKitchen) {
    add('SHOP_EXTERIOR', 'required', false, false);
  }

  // 2. Core preparation, utensils, equipment, water, handwashing, storage, waste, cleaning
  add('PREPARATION_AREA', 'required', false, false);
  add('COOKING_UTENSILS', 'required', false, false);
  add('COOKING_EQUIPMENT', 'required', true, primary === 'juice_fruit_centre');
  add('WATER_SOURCE', 'required', true, false);
  add('HANDWASHING_AREA', 'required', true, false);
  add('FOOD_STORAGE', 'required', true, false);

  // 3. Refrigerator: relevant if usesRefrigeration OR perishable foods handled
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

  // 4. Serving counter (not required for pure cloud/home delivery kitchens)
  if (!isCloudKitchen && !isHomeKitchen) {
    add('SERVING_COUNTER', 'required', true, false);
  }

  add('WASTE_DISPOSAL', 'required', true, false);
  add('CLEANING_SUPPLIES', 'required', true, false);

  // 5. Registration display when registered
  if (
    registration &&
    (isFssaiRegistrationType(registration.registrationType) ||
      registration.registrationType === 'STREET_VENDOR')
  ) {
    add('REGISTRATION_DISPLAY', 'conditional', true, true);
  }

  // 6. Conditional food-specific & operation-specific categories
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
}

export function getChecklistProgress(
  definitions: PhotoRequirementDefinition[],
  states: Record<string, RequirementState>,
  photos: PhotoEvidence[] = []
): ChecklistProgressSummary {
  let completed = 0;
  let capturedCount = 0;
  let locationUnavailableCount = 0;
  let facilityUnavailableCount = 0;
  let notApplicableCount = 0;
  let nextIncompleteId: PhotoCategoryId | null = null;

  const photoMap = new Map(photos.map((p) => [p.id, p]));

  for (const def of definitions) {
    const st = states[def.id];
    const status = st?.status ?? 'not_started';

    if (status === 'captured' || status === 'location_unavailable') {
      completed++;
      capturedCount++;
      const photo = st?.photoId ? photoMap.get(st.photoId) : undefined;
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

  return {
    total: definitions.length,
    completed,
    remaining: Math.max(0, definitions.length - completed),
    capturedCount,
    locationUnavailableCount,
    facilityUnavailableCount,
    notApplicableCount,
    nextIncompleteId,
  };
}

export function computeAssessmentOverallStatus(
  progress: ChecklistProgressSummary
): AssessmentOverallStatus {
  if (progress.total > 0 && progress.remaining === 0) {
    return 'READY_FOR_REVIEW';
  }
  if (progress.completed > 0) {
    return 'EVIDENCE_INCOMPLETE';
  }
  return 'IN_PROGRESS';
}
