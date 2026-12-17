import { EXAM_QUESTION_BANK } from './questionBank.mjs';

export const VALID_TOPIC_TARGETS = {
  personal_hygiene: 15,
  water_ice_safety: 15,
  food_prep_handling: 25,
  food_storage_refrigeration: 25,
  cross_contamination: 20,
  utensils_equipment: 15,
  cooking_frying_oil: 15,
  cleaning_sanitation: 15,
  waste_pest_management: 10,
  food_spoilage_leftovers: 20,
  packaging_sourcing: 10,
  allergens: 5,
  fssai_awareness: 10,
};

export const VALID_BUSINESS_CATEGORIES = [
  'street_food_vendor',
  'pani_puri_chaat',
  'tea_coffee_stall',
  'juice_fruit_centre',
  'vada_pav_snacks',
  'restaurant',
  'dhaba',
  'bakery',
  'sweet_shop',
  'dairy_products',
  'tiffin_service',
  'cloud_kitchen',
  'home_kitchen',
  'food_truck',
  'catering_service',
  'canteen',
  'other',
];

export const VALID_FOOD_TYPES = [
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

const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'advanced']);
const VALID_LANGUAGES = ['en', 'hi', 'mr'];

export function validateQuestionBank(questions = EXAM_QUESTION_BANK) {
  const errors = [];
  const duplicateWarnings = [];
  const numericalWarnings = [];

  const seenIds = new Set();
  const seenCodes = new Set();
  const seenPrompts = new Map();
  const topicCounts = Object.fromEntries(
    Object.keys(VALID_TOPIC_TARGETS).map((k) => [k, 0])
  );
  const difficultyCounts = { easy: 0, medium: 0, advanced: 0 };
  const styleCounts = { scenario: 0, knowledge: 0, regulatory: 0 };
  const businessCoverage = Object.fromEntries(
    VALID_BUSINESS_CATEGORIES.map((k) => [k, 0])
  );
  const foodCoverage = Object.fromEntries(
    VALID_FOOD_TYPES.map((k) => [k, 0])
  );
  const reviewStatusCounts = {};
  let sourceVerifiedCount = 0;
  let awaitingSourceCount = 0;

  for (const q of questions) {
    if (seenIds.has(q.id)) {
      errors.push(`Duplicate question ID: ${q.id}`);
    }
    seenIds.add(q.id);

    if (seenCodes.has(q.questionCode)) {
      errors.push(`Duplicate question code: ${q.questionCode}`);
    }
    seenCodes.add(q.questionCode);

    if (!(q.topicId in VALID_TOPIC_TARGETS)) {
      errors.push(`Invalid topicId on ${q.questionCode}: ${q.topicId}`);
    } else {
      topicCounts[q.topicId] += 1;
    }

    if (!VALID_DIFFICULTIES.has(q.difficulty)) {
      errors.push(`Invalid difficulty on ${q.questionCode}: ${q.difficulty}`);
    } else {
      difficultyCounts[q.difficulty] += 1;
    }

    if (q.questionStyle in styleCounts) {
      styleCounts[q.questionStyle] += 1;
    }

    if (q.reviewStatus === 'APPROVED') {
      errors.push(
        `Accidentally approved AI-generated question: ${q.questionCode}`
      );
    }
    reviewStatusCounts[q.reviewStatus] =
      (reviewStatusCounts[q.reviewStatus] ?? 0) + 1;

    // Language completeness
    for (const lang of VALID_LANGUAGES) {
      if (!q.prompts?.[lang]?.trim()) {
        errors.push(`Missing ${lang} prompt on ${q.questionCode}`);
      }
      if (!q.explanations?.[lang]?.trim()) {
        errors.push(`Missing ${lang} explanation on ${q.questionCode}`);
      }
    }

    // Near-duplicate prompt check
    const normPrompt = (q.prompts?.en ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
    if (seenPrompts.has(normPrompt)) {
      duplicateWarnings.push(
        `Duplicate prompt: ${q.questionCode} matches ${seenPrompts.get(normPrompt)}`
      );
    } else {
      seenPrompts.set(normPrompt, q.questionCode);
    }

    // Options check
    if (!Array.isArray(q.options) || q.options.length !== 4) {
      errors.push(`Question ${q.questionCode} must have exactly 4 options`);
    } else {
      const optIds = new Set();
      const optTextsEn = new Set();
      for (const opt of q.options) {
        if (optIds.has(opt.optionId)) {
          errors.push(`Duplicate optionId ${opt.optionId} on ${q.questionCode}`);
        }
        optIds.add(opt.optionId);
        for (const lang of VALID_LANGUAGES) {
          if (!opt.text?.[lang]?.trim()) {
            errors.push(
              `Missing ${lang} option text (${opt.optionKey}) on ${q.questionCode}`
            );
          }
        }
        const normOpt = (opt.text?.en ?? '').trim().toLowerCase();
        if (optTextsEn.has(normOpt)) {
          errors.push(`Duplicate option text on ${q.questionCode}`);
        }
        optTextsEn.add(normOpt);
      }

      if (!optIds.has(q.correctOptionId)) {
        errors.push(
          `Invalid correctOptionId ${q.correctOptionId} on ${q.questionCode}`
        );
      }
    }

    // Business & food category validation
    for (const bc of q.businessCategoryIds ?? []) {
      if (!(bc in businessCoverage)) {
        errors.push(`Invalid businessCategoryId ${bc} on ${q.questionCode}`);
      } else {
        businessCoverage[bc] += 1;
      }
    }
    for (const ft of q.foodTypeIds ?? []) {
      if (!(ft in foodCoverage)) {
        errors.push(`Invalid foodTypeId ${ft} on ${q.questionCode}`);
      } else {
        foodCoverage[ft] += 1;
      }
    }

    // Source references
    if (!Array.isArray(q.sourceReferences) || q.sourceReferences.length === 0) {
      errors.push(`Missing sourceReferences on ${q.questionCode}`);
    } else {
      const allVerified = q.sourceReferences.every(
        (s) => s.verificationStatus === 'VERIFIED' && Boolean(s.sourceUrl)
      );
      if (allVerified) sourceVerifiedCount += 1;
      else awaitingSourceCount += 1;
    }

    // Flag unverified numerical claims (outside known verified numbers: 5°C, 60°C, 25%, 10500, 2011, 2018, 1 year)
    const promptEn = q.prompts?.en ?? '';
    const numMatches = promptEn.match(/\b\d+\s*(hours?|days?|minutes?|ppm|%|°c)\b/gi);
    if (numMatches) {
      for (const m of numMatches) {
        const lower = m.toLowerCase();
        if (
          !['5°c', '60°c', '25%', '5%'].includes(lower) &&
          !lower.includes('45 minutes') &&
          !lower.includes('2 hours') &&
          !lower.includes('6-hour') &&
          !lower.includes('5-hour') &&
          !lower.includes('6 hour') &&
          !lower.includes('8 hours') &&
          !lower.includes('one year') &&
          !lower.includes('four hours')
        ) {
          numericalWarnings.push(`${q.questionCode}: "${m}"`);
        }
      }
    }
  }

  for (const [topic, expected] of Object.entries(VALID_TOPIC_TARGETS)) {
    if (topicCounts[topic] !== expected) {
      errors.push(
        `Topic ${topic} count mismatch: expected ${expected}, got ${topicCounts[topic]}`
      );
    }
  }

  return {
    valid: errors.length === 0,
    totalQuestions: questions.length,
    totalTranslations: questions.length * 3,
    topicCounts,
    difficultyCounts,
    styleCounts,
    businessCoverage,
    foodCoverage,
    reviewStatusCounts,
    sourceVerifiedCount,
    awaitingSourceCount,
    errors,
    duplicateWarnings,
    numericalWarnings,
  };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('validateQuestionBank.mjs')) {
  const report = validateQuestionBank();
  console.log(JSON.stringify(report, null, 2));
  if (!report.valid) {
    process.exitCode = 1;
  }
}
