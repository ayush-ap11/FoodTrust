import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Module, { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);

const memoryStore = new Map();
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
      __esModule: true,
      default: {
        getItem: async (k) => memoryStore.get(k) ?? null,
        setItem: async (k, v) => {
          memoryStore.set(k, v);
        },
        removeItem: async (k) => {
          memoryStore.delete(k);
        },
        getAllKeys: async () => Array.from(memoryStore.keys()),
        multiRemove: async (keys) => {
          for (const k of keys) memoryStore.delete(k);
        },
      },
    };
  }
  if (request === 'react-native-url-polyfill/auto') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const {
  computeRemainingSeconds,
  computeServerClockOffsetMs,
  formatCountdownMmSs,
  getTimerUrgencyLevel,
} = require('../../.tmp-test/features/exam/examTimer.js');
const {
  applyOptionSelection,
  applyReviewToggle,
  computeExamCounts,
  filterReviewQuestions,
  updateResponseSyncStatus,
} = require('../../.tmp-test/features/exam/examPlayerState.js');
const {
  buildSyntheticDevSession,
  getSyntheticPromptAndOptions,
} = require('../../.tmp-test/features/exam/examDevFixtures.js');
const {
  clearExamDraft,
  loadExamDraft,
  resetSyntheticDevExamDrafts,
  saveExamDraft,
} = require('../../.tmp-test/storage/ExamResponseStorage.js');
const {
  getExamProgress,
  saveExamResponse,
  submitExamSession,
} = require('../../.tmp-test/lib/supabase/examSessionRepository.js');
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');

test('examTimer computes server offset, prevents backward clock-tampering, and formats urgency levels', () => {
  const clientNow = 1_700_000_000_000;
  const serverNowIso = new Date(clientNow + 15_000).toISOString();
  const offset = computeServerClockOffsetMs(serverNowIso, clientNow);
  assert.equal(offset, 15_000);

  const expiresAtIso = new Date(clientNow + 15_000 + 120_000).toISOString();
  // Normal remaining at t=0
  assert.equal(
    computeRemainingSeconds({
      expiresAtIso,
      serverOffsetMs: offset,
      clientNowMs: clientNow,
      durationSeconds: 120,
      monotonicElapsedSeconds: 0,
    }),
    120
  );

  // If device clock rolls back 60s, monotonic floor still limits remaining time
  assert.equal(
    computeRemainingSeconds({
      expiresAtIso,
      serverOffsetMs: offset,
      clientNowMs: clientNow - 60_000,
      durationSeconds: 120,
      monotonicElapsedSeconds: 50,
    }),
    70
  );

  assert.equal(getTimerUrgencyLevel(301), 'normal');
  assert.equal(getTimerUrgencyLevel(300), 'amber');
  assert.equal(getTimerUrgencyLevel(60), 'red');
  assert.equal(getTimerUrgencyLevel(30), 'critical');
  assert.equal(formatCountdownMmSs(125), '02:05');
  assert.equal(formatCountdownMmSs(-5), '00:00');
});

test('examPlayerState handles option selection, clearing, review flags, stale-revision protection, and filtering', () => {
  const built = buildSyntheticDevSession({
    scenarioId: 'B_QUICK_5',
    language: 'en',
  });
  const questions = built.payload.questions;
  const q1 = questions[0].sessionQuestionId;
  const q2 = questions[1].sessionQuestionId;

  let responses = {};
  const sel1 = applyOptionSelection({
    responses,
    sessionQuestionId: q1,
    selectedOptionId: questions[0].options[0].optionId,
  });
  responses = sel1.nextResponses;
  assert.equal(sel1.updated.revision, 1);

  // Mark for review preserves selected option
  const mark1 = applyReviewToggle({ responses, sessionQuestionId: q1 });
  responses = mark1.nextResponses;
  assert.equal(mark1.updated.markedForReview, true);
  assert.equal(mark1.updated.selectedOptionId, questions[0].options[0].optionId);
  assert.equal(mark1.updated.revision, 2);

  // Rapid newer edit (rev 3) cannot have syncStatus overwritten by stale rev 1 ack
  const sel2 = applyOptionSelection({
    responses,
    sessionQuestionId: q1,
    selectedOptionId: questions[0].options[2].optionId,
  });
  responses = sel2.nextResponses;
  assert.equal(sel2.updated.revision, 3);

  const afterStaleAck = updateResponseSyncStatus({
    responses,
    sessionQuestionId: q1,
    revision: 1,
    syncStatus: 'saved_to_server',
  });
  assert.equal(afterStaleAck[q1].syncStatus, 'saved_locally');

  // Clear selection on q1, mark q2 unanswered
  const cleared = applyOptionSelection({
    responses,
    sessionQuestionId: q1,
    selectedOptionId: null,
  });
  responses = cleared.nextResponses;
  assert.equal(responses[q1].selectedOptionId, null);
  assert.equal(responses[q1].markedForReview, true);

  const mark2 = applyReviewToggle({ responses, sessionQuestionId: q2 });
  responses = mark2.nextResponses;

  const counts = computeExamCounts(questions, responses);
  assert.equal(counts.total, 5);
  assert.equal(counts.answered, 0);
  assert.equal(counts.unanswered, 5);
  assert.equal(counts.marked, 2);

  assert.equal(filterReviewQuestions(questions, responses, 'all').length, 5);
  assert.equal(filterReviewQuestions(questions, responses, 'unanswered').length, 5);
  assert.equal(filterReviewQuestions(questions, responses, 'marked').length, 2);
});

test('synthetic dev fixtures cover A-F scenarios, EN/HI/MR language switching, and contain no real answer keys', () => {
  const scenarios = [
    ['A_STANDARD_25', 25, 1200],
    ['B_QUICK_5', 5, 120],
    ['C_EXPIRY_30S', 5, 30],
    ['D_RESUME', 5, 600],
    ['E_OFFLINE_RECOVERY', 5, 300],
    ['F_LONG_TEXT', 5, 300],
  ];

  for (const [id, expectedQ, expectedSec] of scenarios) {
    const built = buildSyntheticDevSession({ scenarioId: id, language: 'en' });
    assert.equal(built.payload.questions.length, expectedQ);
    assert.equal(built.payload.session.durationSeconds, expectedSec);
    assert.equal(built.payload.session.isPracticeOnly, true);
    for (const q of built.payload.questions) {
      assert.equal('correctOptionId' in q, false);
      assert.equal('explanations' in q, false);
    }
  }

  const mrLong = getSyntheticPromptAndOptions('SYN-06-1', 'mr');
  assert.ok(mrLong && mrLong.prompt.length > 50);
  assert.equal(mrLong.optionTexts.length, 4);
});

test('ExamResponseStorage scopes drafts by owner and session and resets only synthetic dev drafts', async () => {
  memoryStore.clear();
  const built = buildSyntheticDevSession({ scenarioId: 'B_QUICK_5', language: 'en' });

  await saveExamDraft({
    ownerId: 'owner_1',
    sessionId: built.payload.session.id,
    currentIndex: 2,
    responses: {},
    payload: built.payload,
    updatedAt: new Date().toISOString(),
  });
  await saveExamDraft({
    ownerId: 'owner_1',
    sessionId: 'real_session_99',
    currentIndex: 1,
    responses: {},
    payload: built.payload,
    updatedAt: new Date().toISOString(),
  });

  // Cross-owner cannot load owner_1 draft
  assert.equal(await loadExamDraft('owner_2', built.payload.session.id), null);
  assert.equal((await loadExamDraft('owner_1', built.payload.session.id))?.currentIndex, 2);

  await resetSyntheticDevExamDrafts();
  assert.equal(await loadExamDraft('owner_1', built.payload.session.id), null);
  assert.notEqual(await loadExamDraft('owner_1', 'real_session_99'), null);

  await clearExamDraft('owner_1', 'real_session_99');
  assert.equal(await loadExamDraft('owner_1', 'real_session_99'), null);
});

test('saveExamResponse, getExamProgress, and submitExamSession RPC wrappers handle acks and submission summaries', async () => {
  const mockClient = {
    rpc: async (fn, params) => {
      if (fn === 'ft_save_exam_response_v1') {
        return {
          data: {
            accepted: true,
            stale: false,
            revision: params.p_revision,
            server_now: '2026-12-17T00:05:00Z',
          },
          error: null,
        };
      }
      if (fn === 'ft_get_exam_progress_v1') {
        return {
          data: {
            server_now: '2026-12-17T00:05:00Z',
            status: 'IN_PROGRESS',
            expires_at: '2026-12-17T00:20:00Z',
            responses: [
              {
                session_question_id: 'sq-1',
                selected_option_id: 'opt-1',
                marked_for_review: true,
                revision: 2,
                updated_at: '2026-12-17T00:04:00Z',
              },
            ],
          },
          error: null,
        };
      }
      if (fn === 'ft_submit_exam_session_v1') {
        return {
          data: {
            status: params.p_is_auto_expiry ? 'EXPIRED' : 'SUBMITTED',
            submitted_at: '2026-12-17T00:10:00Z',
            total_questions: 25,
            answered_count: 20,
            unanswered_count: 5,
            marked_count: 2,
            is_practice_only: true,
            server_now: '2026-12-17T00:10:00Z',
          },
          error: null,
        };
      }
      return { data: null, error: { message: 'UNKNOWN' } };
    },
  };

  const saved = await saveExamResponse(
    {
      sessionId: 's1',
      sessionQuestionId: 'sq-1',
      selectedOptionId: 'opt-1',
      markedForReview: true,
      revision: 2,
    },
    mockClient
  );
  assert.equal(saved.accepted, true);

  const prog = await getExamProgress({ sessionId: 's1' }, mockClient);
  assert.equal(prog.responses.length, 1);
  assert.equal(prog.responses[0].syncStatus, 'saved_to_server');

  const sub = await submitExamSession({ sessionId: 's1', isAutoExpiry: false }, mockClient);
  assert.equal(sub.status, 'SUBMITTED');
  assert.equal(sub.answeredCount, 20);
  assert.equal(sub.unansweredCount, 5);
});

test('examPlayer translations and SQL/testing artifacts exist across EN/HI/MR', () => {
  for (const dict of [en, hi, mr]) {
    assert.ok(dict.examPlayer.offlineBanner.length > 0);
    assert.ok(dict.examPlayer.submitSheet.title.length > 0);
    assert.ok(dict.examPlayer.submitted.title.length > 0);
    assert.ok(dict.examPlayer.devLauncher.scenarios.C_EXPIRY_30S.length > 0);
  }
  const verifyB104Sql = readFileSync(resolve('supabase/b104/03_verify_exam_responses.sql'), 'utf8');
  const masterSql = readFileSync(resolve('supabase/b104/04_master_exam_verification.sql'), 'utf8');
  assert.match(verifyB104Sql, /ft_exam_responses/);
  assert.match(masterSql, /ft_submit_exam_session_v1/);
});
