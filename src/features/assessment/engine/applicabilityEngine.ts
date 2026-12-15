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

export function getApplicableQuestions(
  profile: FoodTrustProfile | null | undefined,
  answers: Record<string, QuestionAnswer> = {},
  bank: QuestionDefinition[] = QUESTION_BANK
): QuestionDefinition[] {
  return bank.filter((q) => isQuestionApplicable(q, profile, answers));
}
