import type { FoodTrustProfile } from '../../../types/profile';
import { QUESTION_BANK } from '../data/questionBank';
import type {
  QuestionAnswer,
  QuestionDefinition,
} from '../types/assessment';

export function isQuestionApplicable(
  question: QuestionDefinition,
  profile: FoodTrustProfile | null | undefined,
  answers: Record<string, QuestionAnswer>
): boolean {
  const rule = question.applicability;

  if (rule.followUpOn) {
    const parentAns = answers[rule.followUpOn.questionId];
    if (!parentAns) return false;
    const matchesParent = parentAns.selectedOptionIds.some((id) =>
      rule.followUpOn?.anyOptionIds.includes(id)
    );
    if (!matchesParent) return false;
  }

  if (rule.always) return true;
  if (!profile) return false;

  const profileCats = new Set([
    profile.categories.primaryCategory,
    ...profile.categories.secondaryCategories,
  ]);
  const foods = profile.foodDetails.foodTypes;
  const practices = profile.foodDetails.practices;
  const dietary = profile.foodDetails.dietaryCategory;
  const services = profile.business.serviceTypes;
  const prepLoc = profile.business.prepLocation;

  let hasAnyCondition = false;
  let matched = false;

  if (rule.businessCategories && rule.businessCategories.length > 0) {
    hasAnyCondition = true;
    if (rule.businessCategories.some((c) => profileCats.has(c))) {
      matched = true;
    }
  }

  if (rule.dietaryAny && rule.dietaryAny.length > 0) {
    hasAnyCondition = true;
    if (dietary && rule.dietaryAny.includes(dietary)) {
      matched = true;
    }
  }

  if (rule.foodTypesAny && rule.foodTypesAny.length > 0) {
    hasAnyCondition = true;
    if (rule.foodTypesAny.some((f) => foods.includes(f))) {
      matched = true;
    }
  }

  if (rule.practicesTrue && rule.practicesTrue.length > 0) {
    hasAnyCondition = true;
    if (rule.practicesTrue.some((p) => practices[p] === true)) {
      matched = true;
    }
  }

  if (rule.serviceTypesAny && rule.serviceTypesAny.length > 0) {
    hasAnyCondition = true;
    if (rule.serviceTypesAny.some((s) => services.includes(s))) {
      matched = true;
    }
  }

  if (rule.prepLocationsAny && rule.prepLocationsAny.length > 0) {
    hasAnyCondition = true;
    if (prepLoc && rule.prepLocationsAny.includes(prepLoc)) {
      matched = true;
    }
  }

  // If only followUpOn was specified, it already matched above
  if (!hasAnyCondition && rule.followUpOn) {
    return true;
  }

  return matched;
}

export type QuestionnaireMode = 'ESSENTIAL' | 'FULL';

export const DEFAULT_QUESTIONNAIRE_MODE: QuestionnaireMode = 'ESSENTIAL';
export const ESSENTIAL_TARGET_COUNT = 11;

/**
 * Core universal food safety pillars ordered by risk/actionability.
 * Used in ESSENTIAL (80/20) mode after business-specific and practice-specific items.
 */
const ESSENTIAL_CORE_PRIORITY_IDS: readonly string[] = [
  'PH_01_WASH_BEFORE_PREP',
  'WI_01_WATER_SOURCE',
  'UE_05_CLEANING_METHOD',
  'PC_03_EXPOSED_FOOD_PROTECTION',
  'FP_06_RAW_COOKED_SEPARATION',
  'OI_03_INGREDIENT_EXPIRY_CHECK',
  'FP_09_UNSOLD_FOOD',
  'CW_01_SURFACE_CLEANING_FREQ',
  'CW_05_COVERED_WASTE_BINS',
  'PC_01_FLIES_INSECTS',
  'PH_08_ILLNESS_MANAGEMENT',
  'PH_03_AFTER_HANDLING_CASH',
  'WI_05_WATER_STORAGE',
  'UE_04_DAMAGED_UTENSILS',
];

const ESSENTIAL_PRACTICE_PRIORITY_IDS: readonly string[] = [
  'OI_05_FRYING_OIL_REUSE',
  'FP_07_REFRIGERATION_PRACTICE',
  'FP_05_MILK_DAIRY_STORAGE',
  'FP_04_CHUTNEY_STORAGE',
  'WI_07_EDIBLE_ICE_SOURCE',
  'FP_01_WASH_VEGETABLES',
  'FP_02_CUT_ONIONS_STORAGE',
  'CS_02_ALLERGEN_COMMUNICATION',
];

function scoreQuestionForEssential(q: QuestionDefinition): number {
  if (q.id.startsWith('BS_')) return 1000;
  const practiceIdx = ESSENTIAL_PRACTICE_PRIORITY_IDS.indexOf(q.id);
  if (practiceIdx !== -1) return 800 - practiceIdx;
  const coreIdx = ESSENTIAL_CORE_PRIORITY_IDS.indexOf(q.id);
  if (coreIdx !== -1) return 600 - coreIdx;
  if (q.riskLevel === 'high') return 300;
  if (q.riskLevel === 'medium') return 200;
  return 100;
}

export function getApplicableQuestions(
  profile: FoodTrustProfile | null | undefined,
  answers: Record<string, QuestionAnswer> = {},
  bank: QuestionDefinition[] = QUESTION_BANK
): QuestionDefinition[] {
  return bank.filter((q) => isQuestionApplicable(q, profile, answers));
}

/**
 * Selects the high-value 80/20 subset (~11 questions) in ESSENTIAL mode,
 * or returns all applicable questions in FULL mode.
 * Selection is deterministic (no randomness) and preserves bank order.
 */
export function selectEssentialQuestions(
  profile: FoodTrustProfile | null | undefined,
  answers: Record<string, QuestionAnswer> = {},
  options?: {
    mode?: QuestionnaireMode;
    targetCount?: number;
    bank?: QuestionDefinition[];
  }
): QuestionDefinition[] {
  const mode = options?.mode ?? DEFAULT_QUESTIONNAIRE_MODE;
  const targetCount = Math.max(1, options?.targetCount ?? ESSENTIAL_TARGET_COUNT);
  const bank = options?.bank ?? QUESTION_BANK;

  const fullApplicable = getApplicableQuestions(profile, answers, bank);
  if (mode === 'FULL' || fullApplicable.length <= targetCount) {
    return fullApplicable;
  }

  // Exclude secondary follow-up questions in ESSENTIAL mode unless already answered
  const candidates = fullApplicable.filter(
    (q) => !q.applicability.followUpOn || Boolean(answers[q.id])
  );
  const pool = candidates.length >= targetCount ? candidates : fullApplicable;

  const bankIndex = new Map<string, number>();
  pool.forEach((q, idx) => bankIndex.set(q.id, idx));

  const ranked = [...pool].sort((a, b) => {
    const diff = scoreQuestionForEssential(b) - scoreQuestionForEssential(a);
    if (diff !== 0) return diff;
    return (bankIndex.get(a.id) ?? 0) - (bankIndex.get(b.id) ?? 0);
  });

  const selectedIds = new Set(ranked.slice(0, targetCount).map((q) => q.id));
  return pool.filter((q) => selectedIds.has(q.id));
}
