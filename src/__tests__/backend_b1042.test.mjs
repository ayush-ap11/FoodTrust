import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);

const {
  applyOptionSelection,
  applyQuestionTimeTick,
  applyReviewToggle,
  canReviewQuestion,
  computeExamCounts,
  filterReviewQuestions,
  getNextPendingQuestion,
  getPendingQuestions,
  getPreviousPendingQuestion,
  getPrimaryExamAction,
  getRemainingPendingCount,
  isQuestionLocked,
} = require('../../.tmp-test/features/exam/examPlayerState.js');

const {
  computeQuestionRemainingSeconds,
  getQuestionTimerUrgency,
} = require('../../.tmp-test/features/exam/examTimer.js');

const { buildSyntheticDevSession } = require('../../.tmp-test/features/exam/examDevFixtures.js');
const { DEFAULT_EXAM_CONFIGURATION } = require('../../.tmp-test/config/examConfig.js');

test('DEFAULT_EXAM_CONFIGURATION includes 60s question timer and 10s warning', () => {
  assert.equal(DEFAULT_EXAM_CONFIGURATION.questionDurationSeconds, 60);
  assert.equal(DEFAULT_EXAM_CONFIGURATION.questionWarningSeconds, 10);
  assert.equal(DEFAULT_EXAM_CONFIGURATION.autoAdvanceOnQuestionExpiry, true);
  assert.equal(DEFAULT_EXAM_CONFIGURATION.lockExpiredQuestions, true);
  assert.equal(DEFAULT_EXAM_CONFIGURATION.strictForwardOnly, false);
});

test('Scenario G pending review jumps Q3 -> Q6 -> Q10 -> Q12 -> Q15 -> Submit Exam', () => {
  const { payload, initialResponses, initialIndex, initialNavigationMode } = buildSyntheticDevSession({
    scenarioId: 'G_PENDING_REVIEW',
    language: 'en',
  });
  assert.equal(initialNavigationMode, 'pending_review');
  assert.equal(initialIndex, 2); // Q3

  const pending = getPendingQuestions(payload.questions, initialResponses, false);
  assert.deepEqual(
    pending.map((p) => p.originalIndex + 1),
    [3, 6, 10, 12, 15]
  );

  // From Q3 -> Q6
  const nextFrom3 = getNextPendingQuestion(payload.questions, initialResponses, 2, false);
  assert.equal(nextFrom3?.originalIndex, 5); // Q6

  // From Q6 -> Q10
  const nextFrom6 = getNextPendingQuestion(payload.questions, initialResponses, 5, false);
  assert.equal(nextFrom6?.originalIndex, 9); // Q10

  // From Q15 wraps around to Q3 if Q3 is still pending
  const nextFrom15 = getNextPendingQuestion(payload.questions, initialResponses, 14, false);
  assert.equal(nextFrom15?.originalIndex, 2); // Q3

  // Previous pending from Q10 jumps to Q6 (skipping Q7, Q8, Q9)
  const prevFrom10 = getPreviousPendingQuestion(payload.questions, initialResponses, 9, false);
  assert.equal(prevFrom10?.originalIndex, 5); // Q6
});

test('Scenario H: selecting an answer on final pending Q15 immediately shows Submit Exam', () => {
  const { payload, initialResponses, initialIndex } = buildSyntheticDevSession({
    scenarioId: 'H_LAST_PENDING',
    language: 'en',
  });
  assert.equal(initialIndex, 14); // Q15
  assert.equal(getRemainingPendingCount(payload.questions, initialResponses, false), 1);

  const beforeSelect = getPrimaryExamAction({
    questions: payload.questions,
    responses: initialResponses,
    currentIndex: 14,
    navigationMode: 'normal',
    sessionFrozen: false,
  });
  assert.equal(beforeSelect.type, 'next');

  // Answer Q15
  const q15 = payload.questions[14];
  const { nextResponses } = applyOptionSelection({
    responses: initialResponses,
    sessionQuestionId: q15.sessionQuestionId,
    selectedOptionId: q15.options[0].optionId,
  });

  const afterSelect = getPrimaryExamAction({
    questions: payload.questions,
    responses: nextResponses,
    currentIndex: 14,
    navigationMode: 'normal',
    sessionFrozen: false,
  });
  assert.equal(afterSelect.type, 'submit_exam');

  // Clearing the answer immediately reverts Submit Exam
  const { nextResponses: clearedResponses } = applyOptionSelection({
    responses: nextResponses,
    sessionQuestionId: q15.sessionQuestionId,
    selectedOptionId: null,
  });
  const afterClear = getPrimaryExamAction({
    questions: payload.questions,
    responses: clearedResponses,
    currentIndex: 14,
    navigationMode: 'normal',
    sessionFrozen: false,
  });
  assert.equal(afterClear.type, 'next');
});

test('Scenario J: mixed states deduplicate unanswered+marked and exclude locked questions', () => {
  const { payload, initialResponses } = buildSyntheticDevSession({
    scenarioId: 'J_MIXED_REVIEW',
    language: 'en',
  });
  const counts = computeExamCounts(payload.questions, initialResponses);
  assert.equal(counts.total, 10);
  assert.equal(counts.answered, 7); // Q1 + Q5..Q10
  assert.equal(counts.unanswered, 3); // Q2, Q3, Q4
  assert.equal(counts.marked, 2); // Q1, Q2
  assert.equal(counts.locked, 1); // Q4
  // Pending unique = Q1 (answered+marked), Q2 (unanswered+marked), Q3 (unanswered) = 3 (Q4 is locked!)
  assert.equal(counts.pendingUnique, 3);

  assert.equal(isQuestionLocked(payload.questions[3], initialResponses, false), true);
  assert.equal(canReviewQuestion(payload.questions[3], initialResponses, false), false);
  assert.equal(canReviewQuestion(payload.questions[0], initialResponses, false), true);

  const pendingFilter = filterReviewQuestions(payload.questions, initialResponses, 'pending');
  assert.deepEqual(
    pendingFilter.map((p) => p.originalIndex + 1),
    [1, 2, 3]
  );
});

test('Question-level timer tracks cumulative budget, locks on expiry, and preserves selected answer', () => {
  const { payload, initialResponses } = buildSyntheticDevSession({
    scenarioId: 'B_QUICK_5',
    language: 'en',
  });
  const q1 = payload.questions[0];

  // Select an answer first
  const sel = applyOptionSelection({
    responses: initialResponses,
    sessionQuestionId: q1.sessionQuestionId,
    selectedOptionId: q1.options[1].optionId,
  });

  // Spend 25 seconds, navigate away, then revisit: remaining must be 35s
  const tick25 = applyQuestionTimeTick({
    responses: sel.nextResponses,
    sessionQuestionId: q1.sessionQuestionId,
    elapsedDeltaSeconds: 25,
    questionDurationSeconds: 60,
  });
  assert.equal(tick25.justExpired, false);
  assert.equal(
    computeQuestionRemainingSeconds({
      timeSpentSeconds: tick25.updated.timeSpentSeconds,
      questionDurationSeconds: 60,
    }),
    35
  );
  assert.equal(getQuestionTimerUrgency(35, 10), 'normal');
  assert.equal(getQuestionTimerUrgency(10, 10), 'warning');

  // Spend remaining 35 seconds -> expires & locks while preserving selectedOptionId
  const tickEnd = applyQuestionTimeTick({
    responses: tick25.nextResponses,
    sessionQuestionId: q1.sessionQuestionId,
    elapsedDeltaSeconds: 35,
    questionDurationSeconds: 60,
    lockOnExpiry: true,
  });
  assert.equal(tickEnd.justExpired, true);
  assert.equal(tickEnd.updated.locked, true);
  assert.equal(tickEnd.updated.timedOut, true);
  assert.equal(tickEnd.updated.selectedOptionId, q1.options[1].optionId);

  // Attempting to change answer after lock is ignored
  const blockedEdit = applyOptionSelection({
    responses: tickEnd.nextResponses,
    sessionQuestionId: q1.sessionQuestionId,
    selectedOptionId: q1.options[2].optionId,
  });
  assert.equal(
    blockedEdit.nextResponses[q1.sessionQuestionId].selectedOptionId,
    q1.options[1].optionId
  );
});

test('Pending review clears mark when answer changes unless kept marked', () => {
  const { payload, initialResponses } = buildSyntheticDevSession({
    scenarioId: 'G_PENDING_REVIEW',
    language: 'en',
  });
  const q3 = payload.questions[2];
  assert.equal(initialResponses[q3.sessionQuestionId].markedForReview, true);

  const changed = applyOptionSelection({
    responses: initialResponses,
    sessionQuestionId: q3.sessionQuestionId,
    selectedOptionId: q3.options[2].optionId,
    clearMarkOnAnswerChange: true,
  });
  assert.equal(changed.updated.markedForReview, false);

  const reMarked = applyReviewToggle({
    responses: changed.nextResponses,
    sessionQuestionId: q3.sessionQuestionId,
    forceValue: true,
  });
  assert.equal(reMarked.updated.markedForReview, true);
});

test('Dashboard avatar initials and B10.4.2 files exist cleanly', () => {
  const avatarSrc = readFileSync(resolve('src/components/navigation/AccountAvatarButton.tsx'), 'utf8');
  assert.ok(avatarSrc.includes('getCandidateInitials'));

  const homeSrc = readFileSync(resolve('src/app/(main)/home.tsx'), 'utf8');
  assert.ok(homeSrc.includes('AccountAvatarButton'));
  assert.ok(homeSrc.includes('LanguageSwitcher'));
  assert.ok(homeSrc.includes('GlassPanel'));

  const layoutSrc = readFileSync(resolve('src/app/(main)/_layout.tsx'), 'utf8');
  assert.ok(layoutSrc.includes('FloatingGlassTabBar'));
});
