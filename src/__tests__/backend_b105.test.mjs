import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const Module = require('node:module');

const memoryStorage = new Map();
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return { Platform: { OS: 'android' }, AppState: { addEventListener: () => ({ remove() {} }) } };
  }
  if (request === '@react-native-async-storage/async-storage') {
    return {
      __esModule: true,
      default: {
        getItem: async (k) => memoryStorage.get(k) ?? null,
        setItem: async (k, v) => {
          memoryStorage.set(k, v);
        },
        removeItem: async (k) => {
          memoryStorage.delete(k);
        },
        getAllKeys: async () => Array.from(memoryStorage.keys()),
        multiRemove: async (keys) => {
          for (const k of keys) memoryStorage.delete(k);
        },
      },
    };
  }
  if (request === 'expo-constants') {
    return { __esModule: true, default: { expoConfig: { extra: {} } } };
  }
  if (request === 'react-native-url-polyfill/auto') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const {
  classifyPerformanceBand,
  classifyQualificationStatus,
  evaluateLocalExamSession,
  selectPriorityRecommendationTopics,
} = require('../../.tmp-test/features/exam/examEvaluation.js');

const {
  buildSyntheticDevSession,
  getSyntheticAnswerKeys,
} = require('../../.tmp-test/features/exam/examDevFixtures.js');

const {
  DEFAULT_EXAM_MARKING_CONFIGURATION,
} = require('../../.tmp-test/config/examConfig.js');

const {
  isSyntheticSessionId,
} = require('../../.tmp-test/storage/ExamResultStorage.js');

const {
  evaluateExamSession,
  getExamResult,
} = require('../../.tmp-test/lib/supabase/examSessionRepository.js');

const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');

test('DEFAULT_EXAM_MARKING_CONFIGURATION matches B10.5 defaults', () => {
  assert.equal(DEFAULT_EXAM_MARKING_CONFIGURATION.marksPerCorrect, 4);
  assert.equal(DEFAULT_EXAM_MARKING_CONFIGURATION.marksPerIncorrect, 0);
  assert.equal(DEFAULT_EXAM_MARKING_CONFIGURATION.marksPerUnanswered, 0);
  assert.equal(DEFAULT_EXAM_MARKING_CONFIGURATION.negativeMarkingEnabled, false);
  assert.equal(DEFAULT_EXAM_MARKING_CONFIGURATION.qualifyingPercentage, 60);
  assert.equal(DEFAULT_EXAM_MARKING_CONFIGURATION.maximumMarks, 100);
});

test('Scenarios M-R evaluate exact scores, bands, and qualification thresholds', () => {
  const cases = [
    ['M_EXCELLENT_96', 24, 1, 0, 96, 'EXCELLENT', 'QUALIFIED'],
    ['N_GOOD_80', 20, 3, 2, 80, 'VERY_GOOD', 'QUALIFIED'],
    ['O_QUALIFIED_60', 15, 10, 0, 60, 'SATISFACTORY', 'QUALIFIED'],
    ['P_NEEDS_IMPROVEMENT_40', 10, 10, 5, 40, 'NEEDS_IMPROVEMENT', 'NEEDS_IMPROVEMENT'],
    ['Q_ALL_UNANSWERED_0', 0, 0, 25, 0, 'NEEDS_IMPROVEMENT', 'NEEDS_IMPROVEMENT'],
    ['R_PERFECT_100', 25, 0, 0, 100, 'EXCELLENT', 'QUALIFIED'],
  ];

  for (const [scenarioId, c, inc, un, marks, band, qual] of cases) {
    const built = buildSyntheticDevSession({ scenarioId, language: 'en' });
    const keys = getSyntheticAnswerKeys(built.payload.questions);
    const res = evaluateLocalExamSession({
      payload: built.payload,
      responses: built.initialResponses,
      syntheticAnswerKeys: keys,
    });
    assert.equal(res.evaluationStatus, 'EVALUATED');
    assert.equal(res.correctCount, c, scenarioId);
    assert.equal(res.incorrectCount, inc, scenarioId);
    assert.equal(res.unansweredCount, un, scenarioId);
    assert.equal(res.correctCount + res.incorrectCount + res.unansweredCount, 25);
    assert.equal(res.marksObtained, marks, scenarioId);
    assert.equal(res.performanceBand, band, scenarioId);
    assert.equal(res.qualificationStatus, qual, scenarioId);
  }
});

test('Scenario S evaluates timed-out answered, timed-out unanswered, and marked questions without double counting', () => {
  const built = buildSyntheticDevSession({
    scenarioId: 'S_QUESTION_TIMEOUT_EVAL',
    language: 'en',
  });
  const keys = getSyntheticAnswerKeys(built.payload.questions);
  const res = evaluateLocalExamSession({
    payload: built.payload,
    responses: built.initialResponses,
    syntheticAnswerKeys: keys,
  });

  // Q1 answered+timedOut (correct), Q2 unanswered+timedOut, Q3 answered+marked+timedOut (correct), Q4 correct, Q5 incorrect
  assert.equal(res.totalQuestions, 5);
  assert.equal(res.correctCount, 3);
  assert.equal(res.incorrectCount, 1);
  assert.equal(res.unansweredCount, 1);
  assert.equal(res.timedOutCount, 3);
  assert.equal(res.markedCount, 1);
  assert.equal(res.marksObtained, 60);
  assert.equal(res.qualificationStatus, 'QUALIFIED');
});

test('5-question live practice exam calculates 4/5 = 80/100 and priority recommendations <= 3', () => {
  const built = buildSyntheticDevSession({
    scenarioId: 'U_LIVE_PRACTICE_5',
    language: 'en',
  });
  const keys = getSyntheticAnswerKeys(built.payload.questions);
  const responses = {};
  built.payload.questions.forEach((q, idx) => {
    responses[q.sessionQuestionId] = {
      sessionQuestionId: q.sessionQuestionId,
      selectedOptionId: idx < 4 ? q.options[0].optionId : q.options[1].optionId,
      markedForReview: false,
      revision: 1,
      syncStatus: 'saved_locally',
      updatedAt: new Date().toISOString(),
    };
  });

  const res = evaluateLocalExamSession({
    payload: built.payload,
    responses,
    syntheticAnswerKeys: keys,
  });
  assert.equal(res.correctCount, 4);
  assert.equal(res.incorrectCount, 1);
  assert.equal(res.marksObtained, 80);
  assert.equal(res.percentage, 80);

  const recs = selectPriorityRecommendationTopics(res.topicResults, 3);
  assert.equal(recs.length, 1);
  assert.equal(recs[0], built.payload.questions[4].topicId);
});

test('Invalid option IDs and missing answer keys enter UNDER_REVIEW instead of silent wrong score', () => {
  const built = buildSyntheticDevSession({
    scenarioId: 'B_QUICK_5',
    language: 'en',
  });
  const keys = getSyntheticAnswerKeys(built.payload.questions);

  const badResponses = {
    [built.payload.questions[0].sessionQuestionId]: {
      sessionQuestionId: built.payload.questions[0].sessionQuestionId,
      selectedOptionId: 'forged_option_id',
      markedForReview: false,
      revision: 1,
      syncStatus: 'saved_locally',
      updatedAt: new Date().toISOString(),
    },
  };
  const badOptRes = evaluateLocalExamSession({
    payload: built.payload,
    responses: badResponses,
    syntheticAnswerKeys: keys,
  });
  assert.equal(badOptRes.evaluationStatus, 'UNDER_REVIEW');
  assert.equal(badOptRes.qualificationStatus, 'UNDER_REVIEW');

  const missingKeyRes = evaluateLocalExamSession({
    payload: built.payload,
    responses: {},
    syntheticAnswerKeys: {},
  });
  assert.equal(missingKeyRes.evaluationStatus, 'UNDER_REVIEW');
});

test('Performance band boundaries and synthetic/real result isolation', () => {
  assert.equal(classifyPerformanceBand(90), 'EXCELLENT');
  assert.equal(classifyPerformanceBand(89.99), 'VERY_GOOD');
  assert.equal(classifyPerformanceBand(70), 'GOOD');
  assert.equal(classifyPerformanceBand(60), 'SATISFACTORY');
  assert.equal(classifyPerformanceBand(59.99), 'NEEDS_IMPROVEMENT');
  assert.equal(classifyQualificationStatus(59.99, 60), 'NEEDS_IMPROVEMENT');
  assert.equal(classifyQualificationStatus(60, 60), 'QUALIFIED');
  assert.equal(isSyntheticSessionId('dev_preview_n_good_80'), true);
  assert.equal(isSyntheticSessionId('f1d2e3c4-0000-4000-8000-000000000001'), false);
});

test('evaluateExamSession and getExamResult RPC wrappers invoke trusted B10.5 RPCs', async () => {
  const calls = [];
  const mockClient = {
    async rpc(fn, params) {
      calls.push({ fn, params });
      return {
        data: {
          id: 'res_1',
          examSessionId: params.p_session_id,
          marksObtained: 80,
          evaluationStatus: 'EVALUATED',
        },
        error: null,
      };
    },
  };

  const evalRes = await evaluateExamSession({ sessionId: 'sess_1' }, mockClient);
  assert.equal(evalRes.marksObtained, 80);
  const getRes = await getExamResult({ sessionId: 'sess_1' }, mockClient);
  assert.equal(getRes?.marksObtained, 80);
  assert.deepEqual(
    calls.map((c) => c.fn),
    ['ft_evaluate_exam_v1', 'ft_get_exam_result_v1']
  );
});

test('B10.5 translations exist across EN/HI/MR and SQL files exist cleanly', () => {
  for (const dict of [en, hi, mr]) {
    assert.ok(dict.examResults.title);
    assert.ok(dict.examResults.evaluatingTitle);
    assert.ok(dict.examResults.bands.EXCELLENT);
    assert.ok(dict.examResults.topicRecommendations.personal_hygiene);
  }
  const sql = readFileSync(resolve('supabase/b105/01_exam_evaluation.sql'), 'utf8');
  assert.ok(sql.includes('ft_evaluate_exam_v1'));
  assert.ok(sql.includes('ft_get_exam_result_v1'));
  assert.ok(sql.includes('ft_exam_results'));
  assert.ok(sql.includes('ft_exam_topic_results'));
});
