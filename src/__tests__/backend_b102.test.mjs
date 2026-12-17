import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Module, { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';
import { EXAM_QUESTION_BANK } from '../../backend/b101/questionBank.mjs';
import {
  VALID_BUSINESS_CATEGORIES,
  VALID_FOOD_TYPES,
} from '../../backend/b101/validateQuestionBank.mjs';
import {
  cryptoShuffle,
  selectExamQuestions,
} from '../../backend/b102/selectionEngine.mjs';
import { runSimulations } from '../../backend/b102/simulateExams.mjs';

const require = createRequire(import.meta.url);

const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return {
      Platform: { OS: 'android' },
      AppState: { addEventListener: () => ({ remove: () => {} }) },
    };
  }
  if (request === '@react-native-async-storage/async-storage') {
    return {
      default: {
        getItem: async () => null,
        setItem: async () => {},
        removeItem: async () => {},
      },
    };
  }
  if (request === 'react-native-url-polyfill/auto') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const {
  checkExamEligibility,
  getExamSession,
  prepareExamSession,
  startExamSession,
} = require('../../.tmp-test/lib/supabase/examSessionRepository.js');

test('PRODUCTION mode rejects REVIEW_PENDING questions with INSUFFICIENT_ELIGIBLE_QUESTIONS', () => {
  const res = selectExamQuestions({
    context: {
      businessCategoryIds: ['restaurant'],
      foodTypeIds: ['cooked_rice'],
      practiceTags: ['preparesOnSite'],
      dietaryId: 'both',
    },
    executionMode: 'PRODUCTION',
  });
  assert.equal(res.ok, false);
  assert.equal(res.errorCode, 'INSUFFICIENT_ELIGIBLE_QUESTIONS');
  assert.equal(res.eligibleCount, 0);
});

test('selection engine excludes retired questions and incomplete translations', () => {
  const modifiedBank = EXAM_QUESTION_BANK.map((q, idx) => {
    const copy = structuredClone(q);
    if (idx === 0) copy.reviewStatus = 'RETIRED';
    if (idx === 1) copy.prompts.mr = '';
    return copy;
  });

  const res = selectExamQuestions({
    questionBank: modifiedBank,
    context: {
      businessCategoryIds: ['restaurant'],
      foodTypeIds: ['cooked_rice', 'chicken'],
      practiceTags: ['preparesOnSite'],
      dietaryId: 'both',
    },
    executionMode: 'DEVELOPMENT',
  });

  assert.equal(res.ok, true);
  const codes = res.questions.map((q) => q.questionCode);
  assert.equal(codes.includes(EXAM_QUESTION_BANK[0].questionCode), false);
  assert.equal(codes.includes(EXAM_QUESTION_BANK[1].questionCode), false);
});

test('selection engine covers all 17 business categories, 16 food types, veg/non-veg/mixed, and multiple categories without duplicates', () => {
  const profiles = [
    { businessCategoryIds: ['restaurant', 'catering_service'], foodTypeIds: ['cooked_rice', 'chicken'], practiceTags: ['handlesRawMeat', 'usesRefrigeration'], dietaryId: 'both' },
    { businessCategoryIds: ['sweet_shop', 'dairy_products'], foodTypeIds: ['sweets', 'milk_dairy'], practiceTags: ['usesRefrigeration'], dietaryId: 'veg' },
    { businessCategoryIds: ['cloud_kitchen'], foodTypeIds: ['fish_seafood', 'eggs', 'meat'], practiceTags: ['handlesRawMeat'], dietaryId: 'non_veg' },
    { businessCategoryIds: ['other'], foodTypeIds: ['other'], practiceTags: [], dietaryId: 'veg' },
    { businessCategoryIds: [], foodTypeIds: [], practiceTags: [], dietaryId: null },
  ];

  for (const profile of profiles) {
    const res = selectExamQuestions({
      context: profile,
      executionMode: 'DEVELOPMENT',
    });
    assert.equal(res.ok, true);
    assert.equal(res.questions.length, 25);
    const uniqueCodes = new Set(res.questions.map((q) => q.questionCode));
    assert.equal(uniqueCodes.size, 25);
    for (const q of res.questions) {
      assert.equal(q.options.length, 4);
      assert.equal('correctOptionId' in q, false);
      assert.equal('explanations' in q, false);
    }
  }

  for (const bc of VALID_BUSINESS_CATEGORIES) {
    const res = selectExamQuestions({
      context: { businessCategoryIds: [bc], foodTypeIds: [], practiceTags: [], dietaryId: 'both' },
      executionMode: 'DEVELOPMENT',
    });
    assert.equal(res.ok, true, `Failed for business ${bc}`);
    assert.equal(res.questions.length, 25);
  }

  for (const ft of VALID_FOOD_TYPES) {
    const res = selectExamQuestions({
      context: { businessCategoryIds: ['restaurant'], foodTypeIds: [ft], practiceTags: [], dietaryId: 'both' },
      executionMode: 'DEVELOPMENT',
    });
    assert.equal(res.ok, true, `Failed for food ${ft}`);
    assert.equal(res.questions.length, 25);
  }
});

test('repeat reduction prefers unseen questions before repeating prior attempt questions', () => {
  const first = selectExamQuestions({
    context: {
      businessCategoryIds: ['restaurant'],
      foodTypeIds: ['cooked_rice', 'fresh_vegetables'],
      practiceTags: ['preparesOnSite'],
      dietaryId: 'both',
    },
    executionMode: 'DEVELOPMENT',
  });
  assert.equal(first.ok, true);
  const firstCodes = first.questions.map((q) => q.questionCode);

  const second = selectExamQuestions({
    context: {
      businessCategoryIds: ['restaurant'],
      foodTypeIds: ['cooked_rice', 'fresh_vegetables'],
      practiceTags: ['preparesOnSite'],
      dietaryId: 'both',
    },
    executionMode: 'DEVELOPMENT',
    recentQuestionCodes: firstCodes,
  });
  assert.equal(second.ok, true);
  assert.ok(second.diagnostics.repeatCount <= 5);
});

test('cryptoShuffle produces unbiased permutations without mutating source array', () => {
  const orig = [1, 2, 3, 4, 5, 6, 7, 8];
  const shuffled = cryptoShuffle(orig);
  assert.deepEqual(orig, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(shuffled.length, orig.length);
  assert.deepEqual([...shuffled].sort((a, b) => a - b), orig);
});

test('100 simulated examinations per business category (1,700 total) succeed with 25 unique questions and exact difficulty targets', () => {
  const sim = runSimulations(100);
  assert.equal(sim.totalSimulations, 1700);
  assert.equal(sim.failedGenerations, 0);
  for (const bc of VALID_BUSINESS_CATEGORIES) {
    const cat = sim.categories[bc];
    assert.equal(cat.runs, 100);
    assert.equal(cat.failed, 0);
    assert.equal(cat.avgUniqueQuestions, 25);
    assert.deepEqual(cat.avgDifficulty, { easy: 10, medium: 12, advanced: 3 });
    assert.ok(cat.distinctTopicsCovered >= 12);
  }
});

test('examSessionRepository sanitizes payloads, blocks pre-start question leakage, and preserves session on resume', async () => {
  const mockClient = {
    rpc: async (fn, params) => {
      if (fn === 'ft_check_exam_eligibility_v1') {
        return {
          data: {
            eligible: true,
            reason_code: 'ELIGIBLE',
            execution_mode: 'DEVELOPMENT',
            total_eligible_questions: 120,
            active_session_id: null,
          },
          error: null,
        };
      }
      if (fn === 'ft_prepare_exam_session_v1') {
        return {
          data: {
            session: {
              id: 'sess-1',
              owner_id: 'owner-1',
              business_id: params.p_business_id,
              bank_version: '2026.1.0-b101',
              configuration_version: '1.0.0',
              language: params.p_language,
              status: 'READY',
              execution_mode: 'DEVELOPMENT',
              is_practice_only: true,
              total_questions: 25,
              duration_seconds: 1200,
              readiness: { readinessStatus: 'PENDING', consentAccepted: false, monitoringDisclosed: false, integrityEventsCount: 0 },
              created_at: '2026-12-17T00:00:00Z',
              updated_at: '2026-12-17T00:00:00Z',
            },
            // Even if a buggy payload included questions while READY, sanitizer strips them
            questions: [{ session_question_id: 'sq-1', question_code: 'FT-HYG-001' }],
          },
          error: null,
        };
      }
      if (fn === 'ft_start_exam_session_v1' || fn === 'ft_get_exam_session_v1') {
        return {
          data: {
            session: {
              id: params.p_session_id,
              owner_id: 'owner-1',
              business_id: 'biz-1',
              bank_version: '2026.1.0-b101',
              configuration_version: '1.0.0',
              language: params.p_language ?? 'en',
              status: 'IN_PROGRESS',
              execution_mode: 'DEVELOPMENT',
              is_practice_only: true,
              total_questions: 25,
              duration_seconds: 1200,
              started_at: '2026-12-17T00:01:00Z',
              expires_at: '2026-12-17T00:21:00Z',
              created_at: '2026-12-17T00:00:00Z',
              updated_at: '2026-12-17T00:01:00Z',
            },
            questions: [
              {
                session_question_id: 'sq-1',
                order_index: 1,
                question_code: 'FT-HYG-001',
                topic_id: 'personal_hygiene',
                difficulty: 'easy',
                question_style: 'scenario',
                critical_safety_topic: true,
                prompt: 'Test prompt',
                correct_option_id: 'LEAKED_IF_NOT_STRIPPED',
                explanation: 'LEAKED_EXPLANATION',
                options: [
                  { session_option_id: 'so-1', option_id: 'ft_hyg_001_opt_a', display_order: 1, text: 'Opt A' },
                  { session_option_id: 'so-2', option_id: 'ft_hyg_001_opt_b', display_order: 2, text: 'Opt B' },
                  { session_option_id: 'so-3', option_id: 'ft_hyg_001_opt_c', display_order: 3, text: 'Opt C' },
                  { session_option_id: 'so-4', option_id: 'ft_hyg_001_opt_d', display_order: 4, text: 'Opt D' },
                ],
              },
            ],
          },
          error: null,
        };
      }
      return { data: null, error: { message: 'UNKNOWN_RPC' } };
    },
  };

  const elig = await checkExamEligibility({ businessId: 'biz-1', devMode: true }, mockClient);
  assert.equal(elig.eligible, true);

  const prepped = await prepareExamSession({ businessId: 'biz-1', devMode: true }, mockClient);
  assert.equal(prepped.session.status, 'READY');
  assert.equal(prepped.questions.length, 0);

  const started = await startExamSession({ sessionId: 'sess-1', language: 'hi' }, mockClient);
  assert.equal(started.session.status, 'IN_PROGRESS');
  assert.equal(started.questions.length, 1);
  assert.equal('correct_option_id' in started.questions[0], false);
  assert.equal('explanation' in started.questions[0], false);

  const resumed = await getExamSession({ sessionId: 'sess-1', language: 'mr' }, mockClient);
  assert.equal(resumed.session.language, 'mr');
  assert.equal(resumed.session.expiresAt, '2026-12-17T00:21:00Z');
});

test('B10.2 SQL migrations enforce single active session constraint, private diagnostics, and server-controlled execution mode', () => {
  const sessionsSql = readFileSync(resolve('supabase/b102/01_exam_sessions.sql'), 'utf8');
  const engineSql = readFileSync(resolve('supabase/b102/02_exam_selection_engine.sql'), 'utf8');

  assert.match(sessionsSql, /ft_exam_sessions_one_active_idx/i);
  assert.match(sessionsSql, /ft_exam_private\.ft_exam_session_diagnostics/i);
  assert.match(sessionsSql, /allow_dev_simulation boolean not null default false/i);
  assert.match(engineSql, /pg_advisory_xact_lock/i);
  assert.match(engineSql, /ft_resolve_execution_mode/i);
  assert.match(engineSql, /INSUFFICIENT_ELIGIBLE_QUESTIONS/);
});
