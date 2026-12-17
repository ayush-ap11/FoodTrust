import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { EXAM_QUESTION_BANK } from '../../backend/b101/questionBank.mjs';
import {
  VALID_BUSINESS_CATEGORIES,
  VALID_FOOD_TYPES,
  validateQuestionBank,
} from '../../backend/b101/validateQuestionBank.mjs';

const require = createRequire(import.meta.url);

const {
  DEFAULT_EXAM_CONFIGURATION,
  EXAM_TOPICS,
} = require('../../.tmp-test/config/examConfig.js');
const {
  sanitizeExamQuestionForClient,
  validateExamConfiguration,
} = require('../../.tmp-test/utils/examSanitizer.js');

test('DEFAULT_EXAM_CONFIGURATION and EXAM_TOPICS are valid and sum to 200 questions', () => {
  const cfgResult = validateExamConfiguration(DEFAULT_EXAM_CONFIGURATION);
  assert.equal(cfgResult.valid, true, cfgResult.errors.join(', '));
  assert.equal(DEFAULT_EXAM_CONFIGURATION.questionsPerExam, 25);
  assert.equal(DEFAULT_EXAM_CONFIGURATION.durationMinutes, 20);
  assert.equal(DEFAULT_EXAM_CONFIGURATION.generalQuestionCount, 15);
  assert.equal(DEFAULT_EXAM_CONFIGURATION.contextSpecificQuestionCount, 10);
  assert.equal(DEFAULT_EXAM_CONFIGURATION.negativeMarkingEnabled, false);

  assert.equal(EXAM_TOPICS.length, 13);
  const totalTarget = EXAM_TOPICS.reduce((acc, t) => acc + t.targetQuestionCount, 0);
  assert.equal(totalTarget, 200);
});

test('200-question multilingual bank passes all structural, translation, and coverage checks', () => {
  const report = validateQuestionBank(EXAM_QUESTION_BANK);
  assert.equal(report.valid, true, report.errors.join('\n'));
  assert.equal(report.totalQuestions, 200);
  assert.equal(report.totalTranslations, 600);
  assert.equal(report.errors.length, 0);
  assert.equal(report.duplicateWarnings.length, 0);
  assert.equal(report.numericalWarnings.length, 0);
  assert.equal(report.reviewStatusCounts.REVIEW_PENDING, 200);
  assert.equal(report.sourceVerifiedCount, 200);

  for (const bc of VALID_BUSINESS_CATEGORIES) {
    assert.ok(report.businessCoverage[bc] > 0, `No coverage for business ${bc}`);
  }
  for (const ft of VALID_FOOD_TYPES) {
    assert.ok(report.foodCoverage[ft] > 0, `No coverage for food ${ft}`);
  }
});

test('validateQuestionBank rejects missing translations, invalid correctOptionId, duplicates, invalid categories, and approved drafts', () => {
  const base = structuredClone(EXAM_QUESTION_BANK[0]);

  const missingTranslation = structuredClone(base);
  missingTranslation.prompts.mr = '   ';
  const r1 = validateQuestionBank([missingTranslation]);
  assert.equal(r1.valid, false);
  assert.ok(r1.errors.some((e) => e.includes('Missing mr prompt')));

  const badCorrect = structuredClone(base);
  badCorrect.correctOptionId = 'nonexistent_opt_z';
  const r2 = validateQuestionBank([badCorrect]);
  assert.equal(r2.valid, false);
  assert.ok(r2.errors.some((e) => e.includes('Invalid correctOptionId')));

  const dupA = structuredClone(base);
  const dupB = structuredClone(base);
  const r3 = validateQuestionBank([dupA, dupB]);
  assert.equal(r3.valid, false);
  assert.ok(r3.errors.some((e) => e.includes('Duplicate question')));

  const badCat = structuredClone(base);
  badCat.businessCategoryIds = ['invalid_business_cat'];
  const r4 = validateQuestionBank([badCat]);
  assert.equal(r4.valid, false);
  assert.ok(r4.errors.some((e) => e.includes('Invalid businessCategoryId')));

  const accidentalApproved = structuredClone(base);
  accidentalApproved.reviewStatus = 'APPROVED';
  const r5 = validateQuestionBank([accidentalApproved]);
  assert.equal(r5.valid, false);
  assert.ok(r5.errors.some((e) => e.includes('Accidentally approved')));
});

test('sanitizeExamQuestionForClient strips answer keys, explanations, and governance fields', () => {
  const q = EXAM_QUESTION_BANK[0];
  const sanitizedEn = sanitizeExamQuestionForClient(q, 'en');
  const sanitizedHi = sanitizeExamQuestionForClient(q, 'hi');

  assert.equal(sanitizedEn.questionCode, q.questionCode);
  assert.equal(sanitizedEn.options.length, 4);
  assert.equal('correctOptionId' in sanitizedEn, false);
  assert.equal('explanations' in sanitizedEn, false);
  assert.equal('sourceReferences' in sanitizedEn, false);
  assert.equal('reviewStatus' in sanitizedEn, false);

  // Language-independent option IDs remain identical across languages
  assert.deepEqual(
    sanitizedEn.options.map((o) => o.optionId),
    sanitizedHi.options.map((o) => o.optionId)
  );
});

test('SQL schema, idempotent seed, and verification scripts enforce private answer-key isolation', () => {
  const schemaSql = readFileSync(resolve('supabase/b101/01_exam_question_bank.sql'), 'utf8');
  const seedSql = readFileSync(resolve('supabase/b101/02_seed_question_bank.sql'), 'utf8');
  const verifySql = readFileSync(resolve('supabase/b101/03_verify_question_bank.sql'), 'utf8');

  assert.match(schemaSql, /create schema if not exists ft_exam_private/i);
  assert.match(schemaSql, /revoke all on schema ft_exam_private from public, anon, authenticated/i);
  assert.match(schemaSql, /alter table ft_exam_private\.ft_exam_answer_keys enable row level security/i);
  assert.match(schemaSql, /ft_exam_question_versions/i);
  assert.match(schemaSql, /revoke all on table[\s\S]*ft_exam_questions[\s\S]*from public, anon, authenticated/i);

  // Idempotent seed checks
  assert.match(seedSql, /on conflict \(id\) do update/i);
  assert.match(seedSql, /on conflict \(question_id\) do update/i);
  assert.match(seedSql, /ft_exam_private\.ft_exam_answer_keys/i);

  assert.match(verifySql, /count\(\*\) = 200/i);
  assert.match(verifySql, /count\(\*\) = 600/i);
  assert.match(verifySql, /count\(\*\) = 800/i);
  assert.match(verifySql, /count\(\*\) = 2400/i);
});

test('mobile src/ bundle does not import backend/b101 or contain answer keys', () => {
  function walk(dir) {
    const out = [];
    for (const entry of readdirSync(dir)) {
      if (entry === '__tests__') continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) {
        out.push(...walk(full));
      } else if (/\.(ts|tsx|js|jsx|json)$/.test(entry)) {
        out.push(full);
      }
    }
    return out;
  }

  const srcFiles = walk(resolve('src'));
  for (const file of srcFiles) {
    const content = readFileSync(file, 'utf8');
    assert.equal(
      content.includes('backend/b101'),
      false,
      `Forbidden backend/b101 reference in ${file}`
    );
    assert.equal(
      content.includes('ft-hyg-001_opt_b'),
      false,
      `Forbidden seeded answer key in ${file}`
    );
  }
});
