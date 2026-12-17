import { createHash } from 'node:crypto';
import { OFFICIAL_SOURCES } from './sources.mjs';
import { PART1_QUESTIONS } from './data/part1_hygiene_water.mjs';
import { PART2_QUESTIONS } from './data/part2_prep_handling.mjs';
import { PART3_QUESTIONS } from './data/part3_storage_refrigeration.mjs';
import { PART4_QUESTIONS } from './data/part4_cross_utensils.mjs';
import { PART5_QUESTIONS } from './data/part5_oil_cleaning_waste.mjs';
import { PART6_QUESTIONS } from './data/part6_spoilage_pkg_allergens_reg.mjs';

export const BANK_VERSION = '2026.1.0-b101';

function deterministicUuid(seed) {
  const hex = createHash('sha256').update(seed).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

const RAW_QUESTIONS = [
  ...PART1_QUESTIONS,
  ...PART2_QUESTIONS,
  ...PART3_QUESTIONS,
  ...PART4_QUESTIONS,
  ...PART5_QUESTIONS,
  ...PART6_QUESTIONS,
];

const OPTION_KEYS = ['A', 'B', 'C', 'D'];

export const EXAM_QUESTION_BANK = RAW_QUESTIONS.map((raw) => {
  const codeLower = raw.code.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const questionId = deterministicUuid(`foodtrust:b101:question:${raw.code}:v1`);
  const options = OPTION_KEYS.map((key) => ({
    optionId: `${codeLower}_opt_${key.toLowerCase()}`,
    optionKey: key,
    text: {
      en: raw.en.options[key],
      hi: raw.hi.options[key],
      mr: raw.mr.options[key],
    },
  }));

  const correctOptionId = `${codeLower}_opt_${raw.correctKey.toLowerCase()}`;
  const sourceRef = OFFICIAL_SOURCES[raw.sourceKey];

  const businessCategoryIds =
    raw.scope === 'GENERAL' && !raw.businessCategoryIds.includes('other')
      ? [...raw.businessCategoryIds, 'other']
      : raw.businessCategoryIds;

  const foodTypeIds =
    raw.scope === 'GENERAL' && !raw.foodTypeIds.includes('other')
      ? [...raw.foodTypeIds, 'other']
      : raw.foodTypeIds;

  return {
    id: questionId,
    questionCode: raw.code,
    questionVersion: 1,
    bankVersion: BANK_VERSION,
    topicId: raw.topicId,
    difficulty: raw.difficulty,
    questionStyle: raw.style,
    applicabilityScope: raw.scope,
    businessCategoryIds,
    foodTypeIds,
    practiceTags: raw.practiceTags,
    criticalSafetyTopic: raw.criticalSafetyTopic,
    prompts: {
      en: raw.en.prompt,
      hi: raw.hi.prompt,
      mr: raw.mr.prompt,
    },
    options,
    correctOptionId,
    explanations: {
      en: raw.en.explanation,
      hi: raw.hi.explanation,
      mr: raw.mr.explanation,
    },
    sourceReferences: sourceRef ? [sourceRef] : [],
    // All AI-generated questions remain REVIEW_PENDING until human approval
    reviewStatus: 'REVIEW_PENDING',
    humanLanguageReviewPending: true,
    active: true,
    createdAt: '2026-12-17T00:00:00.000Z',
    updatedAt: '2026-12-17T00:00:00.000Z',
  };
});
