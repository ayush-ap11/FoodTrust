import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EXAM_QUESTION_BANK, BANK_VERSION } from './questionBank.mjs';
import { validateQuestionBank } from './validateQuestionBank.mjs';

const MAX_SEED_PART_BYTES = 100_000;
const DEFAULT_BATCH_SIZE = 20;

function sqlStr(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function sqlTextArray(values) {
  if (!values || values.length === 0) return "'{}'::text[]";
  return `array[${values.map(sqlStr).join(', ')}]::text[]`;
}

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

const TOPIC_ROWS = [
  ['personal_hygiene', 15, 'Personal Hygiene', 'व्यक्तिगत स्वच्छता', 'वैयक्तिक स्वच्छता'],
  ['water_ice_safety', 15, 'Water and Ice Safety', 'पानी और बर्फ की सुरक्षा', 'पाणी आणि बर्फाची सुरक्षितता'],
  ['food_prep_handling', 25, 'Food Preparation and Handling', 'भोजन तैयार करना और संभालना', 'अन्न तयार करणे आणि हाताळणी'],
  ['food_storage_refrigeration', 25, 'Food Storage and Refrigeration', 'भोजन भंडारण और प्रशीतन', 'अन्न साठवणूक आणि शीतकरण'],
  ['cross_contamination', 20, 'Cross-Contamination', 'क्रॉस-संदूषण से बचाव', 'परस्पर दूषित होण्यापासून बचाव'],
  ['utensils_equipment', 15, 'Utensils and Equipment', 'बर्तन और उपकरण', 'भांडी आणि उपकरणे'],
  ['cooking_frying_oil', 15, 'Cooking and Frying Oil', 'खाना पकाने और तलने का तेल', 'स्वयंपाक आणि तळण्याचे तेल'],
  ['cleaning_sanitation', 15, 'Cleaning and Sanitation', 'सफाई और स्वच्छता', 'स्वच्छता आणि निर्जंतुकीकरण'],
  ['waste_pest_management', 10, 'Waste and Pest Management', 'कचरा और कीट प्रबंधन', 'कचरा आणि कीटक व्यवस्थापन'],
  ['food_spoilage_leftovers', 20, 'Food Spoilage and Leftovers', 'भोजन खराब होना और बचा हुआ भोजन', 'अन्न खराब होणे आणि उरलेले अन्न'],
  ['packaging_sourcing', 10, 'Packaging and Ingredient Sourcing', 'पैकेजिंग और सामग्री खरीद', 'पॅकेजिंग आणि साहित्य खरेदी'],
  ['allergens', 5, 'Allergens', 'एलर्जी कारक तत्व', 'ॲलर्जी घटक'],
  ['fssai_awareness', 10, 'FSSAI Awareness', 'FSSAI जागरूकता', 'FSSAI जनजागृती'],
];

const validation = validateQuestionBank(EXAM_QUESTION_BANK);
if (!validation.valid) {
  throw new Error(`Question bank validation failed:\n${validation.errors.join('\n')}`);
}

function buildTopicsAndConfigLines() {
  const lines = [
    '-- 1. Exam Configuration',
    `insert into public.ft_exam_configs (
  config_version, bank_version, questions_per_exam, duration_minutes,
  general_question_count, context_specific_question_count,
  options_per_question, correct_answers_per_question,
  negative_marking_enabled, shuffle_questions, shuffle_options,
  supported_languages, active
) values (
  '1.0.0', ${sqlStr(BANK_VERSION)}, 25, 20,
  15, 10,
  4, 1,
  false, true, true,
  array['en','hi','mr']::text[], true
)
on conflict (config_version) do update set
  bank_version = excluded.bank_version,
  updated_at = now();`,
    '',
    '-- 2. Exam Topics',
  ];

  for (const [id, count, en, hi, mr] of TOPIC_ROWS) {
    lines.push(
      `insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values (${sqlStr(id)}, ${count}, ${sqlStr(en)}, ${sqlStr(hi)}, ${sqlStr(mr)}) on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;`
    );
  }

  return lines;
}

function buildQuestionSqlLines(q) {
  const lines = [];

  // Preserve human review_status and human_language_review_pending on re-run.
  lines.push(
    `insert into public.ft_exam_questions (id, question_code, question_version, bank_version, topic_id, difficulty, question_style, applicability_scope, practice_tags, critical_safety_topic, review_status, human_language_review_pending, active) values (${sqlStr(q.id)}::uuid, ${sqlStr(q.questionCode)}, ${q.questionVersion}, ${sqlStr(q.bankVersion)}, ${sqlStr(q.topicId)}, ${sqlStr(q.difficulty)}, ${sqlStr(q.questionStyle)}, ${sqlStr(q.applicabilityScope)}, ${sqlTextArray(q.practiceTags)}, ${q.criticalSafetyTopic}, ${sqlStr(q.reviewStatus)}, ${q.humanLanguageReviewPending}, ${q.active}) on conflict (id) do update set bank_version = excluded.bank_version, difficulty = excluded.difficulty, question_style = excluded.question_style, applicability_scope = excluded.applicability_scope, practice_tags = excluded.practice_tags, critical_safety_topic = excluded.critical_safety_topic, updated_at = now();`
  );

  for (const lang of ['en', 'hi', 'mr']) {
    lines.push(
      `insert into public.ft_exam_question_translations (question_id, language_code, prompt) values (${sqlStr(q.id)}::uuid, ${sqlStr(lang)}, ${sqlStr(q.prompts[lang])}) on conflict (question_id, language_code) do update set prompt = excluded.prompt;`
    );
  }

  q.options.forEach((opt, idx) => {
    lines.push(
      `insert into public.ft_exam_options (id, question_id, option_key, display_order) values (${sqlStr(opt.optionId)}, ${sqlStr(q.id)}::uuid, ${sqlStr(opt.optionKey)}, ${idx + 1}) on conflict (id) do update set display_order = excluded.display_order;`
    );
    for (const lang of ['en', 'hi', 'mr']) {
      lines.push(
        `insert into public.ft_exam_option_translations (option_id, language_code, option_text) values (${sqlStr(opt.optionId)}, ${sqlStr(lang)}, ${sqlStr(opt.text[lang])}) on conflict (option_id, language_code) do update set option_text = excluded.option_text;`
      );
    }
  });

  lines.push(
    `insert into ft_exam_private.ft_exam_answer_keys (question_id, correct_option_id, explanation_en, explanation_hi, explanation_mr) values (${sqlStr(q.id)}::uuid, ${sqlStr(q.correctOptionId)}, ${sqlStr(q.explanations.en)}, ${sqlStr(q.explanations.hi)}, ${sqlStr(q.explanations.mr)}) on conflict (question_id) do update set correct_option_id = excluded.correct_option_id, explanation_en = excluded.explanation_en, explanation_hi = excluded.explanation_hi, explanation_mr = excluded.explanation_mr, updated_at = now();`
  );

  q.sourceReferences.forEach((src, idx) => {
    const srcId = deterministicUuid(`foodtrust:b101:src:${q.questionCode}:${idx}`);
    lines.push(
      `insert into public.ft_exam_source_references (id, question_id, source_organization, document_title, source_url, section_or_page, review_date, classification, verification_status) values (${sqlStr(srcId)}::uuid, ${sqlStr(q.id)}::uuid, ${sqlStr(src.sourceOrganization)}, ${sqlStr(src.documentTitle)}, ${sqlStr(src.sourceUrl)}, ${sqlStr(src.sectionOrPage)}, ${sqlStr(src.reviewDate)}::date, ${sqlStr(src.classification)}, ${sqlStr(src.verificationStatus)}) on conflict (id) do update set source_url = excluded.source_url, review_date = excluded.review_date, verification_status = excluded.verification_status;`
    );
  });

  for (const bc of q.businessCategoryIds) {
    lines.push(
      `insert into public.ft_exam_question_businesses (question_id, business_category_id) values (${sqlStr(q.id)}::uuid, ${sqlStr(bc)}) on conflict do nothing;`
    );
  }
  for (const ft of q.foodTypeIds) {
    lines.push(
      `insert into public.ft_exam_question_foods (question_id, food_type_id) values (${sqlStr(q.id)}::uuid, ${sqlStr(ft)}) on conflict do nothing;`
    );
  }

  const snapshot = {
    questionCode: q.questionCode,
    topicId: q.topicId,
    difficulty: q.difficulty,
    prompts: q.prompts,
    options: q.options,
  };
  lines.push(
    `insert into public.ft_exam_question_versions (question_id, question_version, snapshot_json, changed_by) values (${sqlStr(q.id)}::uuid, ${q.questionVersion}, ${sqlStr(JSON.stringify(snapshot))}::jsonb, 'b101_seed') on conflict (question_id, question_version) do nothing;`
  );

  return lines;
}

function buildQuestionBatchSql(questions, startNumber, endNumber, partIndex) {
  const lines = [
    `-- B10.1 Split Seed Part ${String(partIndex).padStart(2, '0')}: Questions ${String(startNumber).padStart(3, '0')}-${String(endNumber).padStart(3, '0')}`,
    `-- Bank Version: ${BANK_VERSION} | Batch Count: ${questions.length}`,
    '-- Prerequisites: 01_exam_question_bank.sql and 00_topics_and_config.sql',
    '-- Idempotent & non-destructive: safe to re-run; preserves existing human review_status.',
    '',
    'begin;',
    'set local search_path = pg_catalog, public, ft_exam_private;',
    '',
  ];

  for (const q of questions) {
    lines.push(...buildQuestionSqlLines(q));
  }

  lines.push('', 'commit;', '');
  return lines.join('\n');
}

const sqlLines = [
  '-- B10.1 Idempotent Seed Migration: FoodTrust Multilingual Food Safety Question Bank',
  `-- Bank Version: ${BANK_VERSION} | Total Logical Questions: ${EXAM_QUESTION_BANK.length}`,
  '-- Safe for repeated execution (ON CONFLICT DO UPDATE / DO NOTHING).',
  '-- Keep outside mobile bundle; run in Supabase SQL Editor after 01_exam_question_bank.sql.',
  '',
  'begin;',
  'set local search_path = pg_catalog, public, ft_exam_private;',
  '',
  ...buildTopicsAndConfigLines(),
  '',
  '-- 3. Questions, Translations, Options, Answer Keys, Sources & Applicability',
];

for (const q of EXAM_QUESTION_BANK) {
  sqlLines.push(...buildQuestionSqlLines(q));
}

sqlLines.push('', 'commit;', '');

const seedPath = resolve('supabase/b101/02_seed_question_bank.sql');
writeFileSync(seedPath, sqlLines.join('\n'), 'utf8');

// Generate split seed files under supabase/b101/seed_parts/ (each <= 100 KB UTF-8)
const seedPartsDir = resolve('supabase/b101/seed_parts');
mkdirSync(seedPartsDir, { recursive: true });

for (const existing of readdirSync(seedPartsDir)) {
  if (/^\d{2}_questions_\d{3}_\d{3}\.sql$/.test(existing)) {
    unlinkSync(resolve(seedPartsDir, existing));
  }
}

const topicsAndConfigSql = [
  '-- B10.1 Split Seed Part 00: Exam Configuration & Topics',
  `-- Bank Version: ${BANK_VERSION} | Topics: ${TOPIC_ROWS.length}`,
  '-- Prerequisites: 01_exam_question_bank.sql',
  '-- Idempotent: safe to re-run.',
  '',
  'begin;',
  'set local search_path = pg_catalog, public, ft_exam_private;',
  '',
  ...buildTopicsAndConfigLines(),
  '',
  'commit;',
  '',
].join('\n');

const topicsAndConfigBytes = Buffer.byteLength(topicsAndConfigSql, 'utf8');
if (topicsAndConfigBytes > MAX_SEED_PART_BYTES) {
  throw new Error(`00_topics_and_config.sql exceeds ${MAX_SEED_PART_BYTES} bytes (${topicsAndConfigBytes})`);
}

const generatedParts = [];
const topicsConfigFilename = '00_topics_and_config.sql';
writeFileSync(resolve(seedPartsDir, topicsConfigFilename), topicsAndConfigSql, 'utf8');
generatedParts.push({ filename: topicsConfigFilename, bytes: topicsAndConfigBytes, questions: 0 });

let cursor = 0;
let partIndex = 1;
while (cursor < EXAM_QUESTION_BANK.length) {
  let batchSize = Math.min(DEFAULT_BATCH_SIZE, EXAM_QUESTION_BANK.length - cursor);
  let batchSql = '';
  let batchBytes = 0;

  while (batchSize >= 1) {
    const slice = EXAM_QUESTION_BANK.slice(cursor, cursor + batchSize);
    batchSql = buildQuestionBatchSql(slice, cursor + 1, cursor + batchSize, partIndex);
    batchBytes = Buffer.byteLength(batchSql, 'utf8');
    if (batchBytes <= MAX_SEED_PART_BYTES) {
      break;
    }
    batchSize -= 1;
  }

  if (batchSize < 1 || batchBytes > MAX_SEED_PART_BYTES) {
    throw new Error(
      `Single question at index ${cursor} exceeds ${MAX_SEED_PART_BYTES} bytes (${batchBytes} bytes).`
    );
  }

  const filename = `${String(partIndex).padStart(2, '0')}_questions_${String(cursor + 1).padStart(3, '0')}_${String(cursor + batchSize).padStart(3, '0')}.sql`;
  writeFileSync(resolve(seedPartsDir, filename), batchSql, 'utf8');
  generatedParts.push({ filename, bytes: batchBytes, questions: batchSize });

  cursor += batchSize;
  partIndex += 1;
}

// Generate internal human-review document outside src/
const reviewLines = [
  '# FoodTrust B10.1 Internal Question Bank Review Document',
  '',
  '> **IMPORTANT**: This document contains full answer keys and explanations for internal human review ONLY.',
  '> It MUST remain outside the React Native (`src/`) mobile bundle.',
  '> FoodTrust is an educational self-assessment tool and is NOT an official FSSAI examination or government certification programme.',
  '',
  `- **Bank Version**: ${BANK_VERSION}`,
  `- **Total Logical Questions**: ${validation.totalQuestions}`,
  `- **Total Language Versions**: ${validation.totalTranslations} (EN, HI, MR)`,
  `- **Review Status**: ${JSON.stringify(validation.reviewStatusCounts)}`,
  `- **Source Verification**: ${validation.sourceVerifiedCount} verified, ${validation.awaitingSourceCount} awaiting verification`,
  '',
];

for (const q of EXAM_QUESTION_BANK) {
  const correctOpt = q.options.find((o) => o.optionId === q.correctOptionId);
  const src = q.sourceReferences[0];
  reviewLines.push(
    `## ${q.questionCode} (${q.topicId} | ${q.difficulty} | ${q.questionStyle} | ${q.reviewStatus})`,
    `- **Scope**: ${q.applicabilityScope} | **Businesses**: ${q.businessCategoryIds.join(', ')} | **Foods**: ${q.foodTypeIds.join(', ')}`,
    `- **Source**: ${src.sourceOrganization} — *${src.documentTitle}* (${src.sectionOrPage}) [${src.sourceUrl}] (${src.verificationStatus})`,
    '',
    `**EN**: ${q.prompts.en}`,
    ...q.options.map((o) => `  - **${o.optionKey}**: ${o.text.en}${o.optionId === q.correctOptionId ? ' ✅' : ''}`),
    `  - *Explanation (EN)*: ${q.explanations.en}`,
    '',
    `**HI**: ${q.prompts.hi}`,
    ...q.options.map((o) => `  - **${o.optionKey}**: ${o.text.hi}`),
    `  - *Explanation (HI)*: ${q.explanations.hi}`,
    '',
    `**MR**: ${q.prompts.mr}`,
    ...q.options.map((o) => `  - **${o.optionKey}**: ${o.text.mr}`),
    `  - *Explanation (MR)*: ${q.explanations.mr}`,
    '',
    `**Correct Option**: ${correctOpt?.optionKey} (${q.correctOptionId})`,
    ''
  );
}

const reviewPath = resolve('backend/b101/REVIEW_DOCUMENT.md');
writeFileSync(reviewPath, reviewLines.join('\n'), 'utf8');

console.log(`Generated ${seedPath} (${sqlLines.length} lines) and ${reviewPath} (${reviewLines.length} lines).`);
console.log(`Generated ${generatedParts.length} split SQL files in ${seedPartsDir}:`);
for (const part of generatedParts) {
  console.log(`  - ${part.filename}: ${(part.bytes / 1024).toFixed(2)} KB (${part.bytes} bytes, ${part.questions} questions)`);
}
