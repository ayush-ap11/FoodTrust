import { randomInt, randomUUID } from 'node:crypto';
import { EXAM_QUESTION_BANK } from '../b101/questionBank.mjs';

export const DEFAULT_SELECTION_CONFIG = {
  totalQuestions: 25,
  durationSeconds: 20 * 60,
  bucketTargets: {
    GENERAL: 15,
    BUSINESS_SPECIFIC: 5,
    FOOD_SPECIFIC: 3,
    PRACTICE_SPECIFIC: 2,
  },
  difficultyTargets: {
    easy: 10,
    medium: 12,
    advanced: 3,
  },
  maxPerTopic: 4,
};

/**
 * Unbiased Fisher-Yates shuffle using cryptographically strong randomInt.
 */
export function cryptoShuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function extractActivePractices(practicesObj) {
  if (!practicesObj || typeof practicesObj !== 'object') return [];
  return Object.entries(practicesObj)
    .filter(([, val]) => val === true || val === 'yes')
    .map(([key]) => key);
}

export function hasCompleteTranslations(question) {
  for (const lang of ['en', 'hi', 'mr']) {
    if (!question.prompts?.[lang]?.trim()) return false;
    if (!Array.isArray(question.options) || question.options.length !== 4) {
      return false;
    }
    for (const opt of question.options) {
      if (!opt.text?.[lang]?.trim()) return false;
    }
  }
  return true;
}

export function isQuestionEligibleForContext(question, context, executionMode) {
  if (!question.active) return false;
  if (!hasCompleteTranslations(question)) return false;

  if (executionMode === 'PRODUCTION') {
    if (
      question.reviewStatus !== 'APPROVED' ||
      question.humanLanguageReviewPending === true
    ) {
      return false;
    }
  } else {
    // DEVELOPMENT simulation permits REVIEW_PENDING / SOURCE_VERIFIED / APPROVED, never RETIRED
    if (question.reviewStatus === 'RETIRED' || question.reviewStatus === 'DRAFT') {
      return false;
    }
  }

  const businessSet = new Set(context.businessCategoryIds ?? []);
  const foodSet = new Set(context.foodTypeIds ?? []);
  const practiceSet = new Set(context.practiceTags ?? []);

  // Dietary safety filter: strictly veg businesses shouldn't get raw meat/fish-only questions unless general
  const isStrictVeg = context.dietaryId === 'veg';
  if (
    isStrictVeg &&
    question.applicabilityScope !== 'GENERAL' &&
    question.foodTypeIds?.some((f) => ['meat', 'chicken', 'fish_seafood'].includes(f)) &&
    !question.foodTypeIds?.some((f) => !['meat', 'chicken', 'fish_seafood', 'eggs'].includes(f))
  ) {
    return false;
  }

  if (question.applicabilityScope === 'GENERAL') {
    return true;
  }

  const matchesBusiness =
    businessSet.size === 0 ||
    question.businessCategoryIds?.some((b) => businessSet.has(b));
  const matchesFood =
    foodSet.size === 0 || question.foodTypeIds?.some((f) => foodSet.has(f));
  const matchesPractice =
    practiceSet.size === 0 ||
    question.practiceTags?.some((p) => practiceSet.has(p));

  if (question.applicabilityScope === 'BUSINESS_SPECIFIC') {
    return Boolean(matchesBusiness);
  }
  if (question.applicabilityScope === 'FOOD_SPECIFIC') {
    return Boolean(matchesFood || matchesBusiness);
  }
  if (question.applicabilityScope === 'PRACTICE_SPECIFIC') {
    return Boolean(matchesPractice && (matchesBusiness || matchesFood));
  }
  return false;
}

function getNearestDifficultyOrder(target) {
  if (target === 'easy') return ['easy', 'medium', 'advanced'];
  if (target === 'advanced') return ['advanced', 'medium', 'easy'];
  return ['medium', 'easy', 'advanced'];
}

export function selectExamQuestions({
  questionBank = EXAM_QUESTION_BANK,
  context,
  executionMode = 'DEVELOPMENT',
  recentQuestionCodes = [],
  config = DEFAULT_SELECTION_CONFIG,
}) {
  const recentSet = new Set(recentQuestionCodes);
  const eligible = questionBank.filter((q) =>
    isQuestionEligibleForContext(q, context, executionMode)
  );

  // Deduplicate by questionCode (never select multiple versions of same logical question)
  const uniqueByCode = new Map();
  for (const q of eligible) {
    const existing = uniqueByCode.get(q.questionCode);
    if (!existing || q.questionVersion > existing.questionVersion) {
      uniqueByCode.set(q.questionCode, q);
    }
  }
  const uniqueEligible = Array.from(uniqueByCode.values());

  if (uniqueEligible.length < config.totalQuestions) {
    return {
      ok: false,
      errorCode: 'INSUFFICIENT_ELIGIBLE_QUESTIONS',
      eligibleCount: uniqueEligible.length,
      requiredCount: config.totalQuestions,
    };
  }

  // Classify into primary buckets with contextual relevance
  const businessSet = new Set(context.businessCategoryIds ?? []);
  const foodSet = new Set(context.foodTypeIds ?? []);
  const practiceSet = new Set(context.practiceTags ?? []);

  const buckets = {
    PRACTICE_SPECIFIC: [],
    FOOD_SPECIFIC: [],
    BUSINESS_SPECIFIC: [],
    GENERAL: [],
  };

  for (const q of uniqueEligible) {
    const hasPracticeMatch = q.practiceTags?.some((p) => practiceSet.has(p));
    const hasFoodMatch = q.foodTypeIds?.some((f) => foodSet.has(f));
    const hasBizMatch = q.businessCategoryIds?.some((b) => businessSet.has(b));

    if (q.applicabilityScope === 'PRACTICE_SPECIFIC' || (hasPracticeMatch && q.applicabilityScope !== 'GENERAL')) {
      buckets.PRACTICE_SPECIFIC.push(q);
    } else if (q.applicabilityScope === 'FOOD_SPECIFIC' && hasFoodMatch) {
      buckets.FOOD_SPECIFIC.push(q);
    } else if (q.applicabilityScope === 'BUSINESS_SPECIFIC' && hasBizMatch) {
      buckets.BUSINESS_SPECIFIC.push(q);
    } else if (q.applicabilityScope === 'GENERAL') {
      buckets.GENERAL.push(q);
    } else if (hasFoodMatch) {
      buckets.FOOD_SPECIFIC.push(q);
    } else if (hasBizMatch) {
      buckets.BUSINESS_SPECIFIC.push(q);
    } else {
      buckets.GENERAL.push(q);
    }
  }

  // Shuffle each bucket, prioritizing unseen questions before recently seen ones
  for (const key of Object.keys(buckets)) {
    const unseen = cryptoShuffle(buckets[key].filter((q) => !recentSet.has(q.questionCode)));
    const seen = cryptoShuffle(buckets[key].filter((q) => recentSet.has(q.questionCode)));
    buckets[key] = [...unseen, ...seen];
  }

  const selected = [];
  const selectedCodes = new Set();
  const topicCounts = {};
  const diffCounts = { easy: 0, medium: 0, advanced: 0 };
  const bucketCounts = {
    PRACTICE_SPECIFIC: 0,
    FOOD_SPECIFIC: 0,
    BUSINESS_SPECIFIC: 0,
    GENERAL: 0,
  };
  const fallbackEvents = [];
  let difficultyDeviations = 0;

  const remainingDiffNeed = { ...config.difficultyTargets };

  function pickFromPool(pool, targetBucketName, enforceTopicCap) {
    // Pick desired difficulty (largest remaining need first)
    const desiredDiffs = Object.entries(remainingDiffNeed)
      .filter(([, need]) => need > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([d]) => d);

    const diffSearchOrder =
      desiredDiffs.length > 0
        ? getNearestDifficultyOrder(desiredDiffs[0])
        : ['medium', 'easy', 'advanced'];

    for (const diff of diffSearchOrder) {
      const idx = pool.findIndex((q) => {
        if (selectedCodes.has(q.questionCode)) return false;
        if (q.difficulty !== diff) return false;
        if (enforceTopicCap && (topicCounts[q.topicId] ?? 0) >= config.maxPerTopic) {
          return false;
        }
        return true;
      });
      if (idx !== -1) {
        const [chosen] = pool.splice(idx, 1);
        selected.push(chosen);
        selectedCodes.add(chosen.questionCode);
        topicCounts[chosen.topicId] = (topicCounts[chosen.topicId] ?? 0) + 1;
        diffCounts[chosen.difficulty] += 1;
        bucketCounts[targetBucketName] += 1;
        if (remainingDiffNeed[chosen.difficulty] > 0) {
          remainingDiffNeed[chosen.difficulty] -= 1;
        } else {
          difficultyDeviations += 1;
        }
        return true;
      }
    }
    return false;
  }

  const bucketPlan = [
    {
      name: 'PRACTICE_SPECIFIC',
      target: config.bucketTargets.PRACTICE_SPECIFIC,
      fallbacks: ['FOOD_SPECIFIC', 'BUSINESS_SPECIFIC', 'GENERAL'],
    },
    {
      name: 'FOOD_SPECIFIC',
      target: config.bucketTargets.FOOD_SPECIFIC,
      fallbacks: ['BUSINESS_SPECIFIC', 'GENERAL'],
    },
    {
      name: 'BUSINESS_SPECIFIC',
      target: config.bucketTargets.BUSINESS_SPECIFIC,
      fallbacks: ['GENERAL', 'FOOD_SPECIFIC'],
    },
    {
      name: 'GENERAL',
      target: config.bucketTargets.GENERAL,
      fallbacks: ['BUSINESS_SPECIFIC', 'FOOD_SPECIFIC', 'PRACTICE_SPECIFIC'],
    },
  ];

  for (const step of bucketPlan) {
    let picked = 0;
    while (picked < step.target) {
      if (pickFromPool(buckets[step.name], step.name, true)) {
        picked += 1;
        continue;
      }
      let fellBack = false;
      for (const fb of step.fallbacks) {
        if (pickFromPool(buckets[fb], fb, true)) {
          fallbackEvents.push(`${step.name}->${fb}`);
          picked += 1;
          fellBack = true;
          break;
        }
      }
      if (!fellBack) break;
    }
  }

  // Relax topic cap if still below 25
  if (selected.length < config.totalQuestions) {
    const allRemaining = cryptoShuffle(
      uniqueEligible.filter((q) => !selectedCodes.has(q.questionCode))
    );
    while (selected.length < config.totalQuestions && allRemaining.length > 0) {
      const next = allRemaining.shift();
      selected.push(next);
      selectedCodes.add(next.questionCode);
      topicCounts[next.topicId] = (topicCounts[next.topicId] ?? 0) + 1;
      diffCounts[next.difficulty] += 1;
      difficultyDeviations += 1;
      fallbackEvents.push('TOPIC_CAP_RELAXED');
    }
  }

  const finalQuestions = cryptoShuffle(selected).map((q, index) => {
    const shuffledOptions = cryptoShuffle(q.options).map((opt, optIdx) => ({
      sessionOptionId: randomUUID(),
      optionId: opt.optionId,
      displayOrder: optIdx + 1,
      text: opt.text,
    }));

    return {
      sessionQuestionId: randomUUID(),
      orderIndex: index + 1,
      questionId: q.id,
      questionCode: q.questionCode,
      questionVersion: q.questionVersion,
      topicId: q.topicId,
      difficulty: q.difficulty,
      questionStyle: q.questionStyle,
      applicabilityScope: q.applicabilityScope,
      criticalSafetyTopic: q.criticalSafetyTopic,
      prompts: q.prompts,
      options: shuffledOptions,
    };
  });

  return {
    ok: true,
    executionMode,
    questions: finalQuestions,
    diagnostics: {
      eligiblePoolSize: uniqueEligible.length,
      bucketCounts,
      difficultyCounts: diffCounts,
      topicCounts,
      fallbackEvents,
      difficultyDeviations,
      repeatCount: finalQuestions.filter((q) => recentSet.has(q.questionCode)).length,
    },
  };
}
