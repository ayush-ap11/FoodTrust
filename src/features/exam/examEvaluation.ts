import { DEFAULT_EXAM_MARKING_CONFIGURATION } from '../../config/examConfig';
import type {
  ExamCandidateResponse,
  ExamEvaluationResult,
  ExamMarkingConfiguration,
  ExamPerformanceBand,
  ExamQualificationStatus,
  ExamSessionPayload,
  ExamTopicId,
  ExamTopicResult,
} from '../../types/exam';

export function classifyPerformanceBand(percentage: number): ExamPerformanceBand {
  if (percentage >= 90) return 'EXCELLENT';
  if (percentage >= 80) return 'VERY_GOOD';
  if (percentage >= 70) return 'GOOD';
  if (percentage >= 60) return 'SATISFACTORY';
  return 'NEEDS_IMPROVEMENT';
}

export function classifyQualificationStatus(
  exactPercentage: number,
  qualifyingPercentage: number
): ExamQualificationStatus {
  return exactPercentage >= qualifyingPercentage ? 'QUALIFIED' : 'NEEDS_IMPROVEMENT';
}

/**
 * Evaluates a synthetic/local-preview exam session deterministically using
 * an explicit map of questionCode -> correctOptionId (never real B10.1 keys).
 */
export function evaluateLocalExamSession(params: {
  payload: ExamSessionPayload;
  responses: Record<string, ExamCandidateResponse>;
  syntheticAnswerKeys: Record<string, string>;
  markingConfig?: ExamMarkingConfiguration;
  submittedAtIso?: string;
}): ExamEvaluationResult {
  const {
    payload,
    responses,
    syntheticAnswerKeys,
    markingConfig = DEFAULT_EXAM_MARKING_CONFIGURATION,
    submittedAtIso = new Date().toISOString(),
  } = params;

  const questions = payload.questions;
  const totalQuestions = questions.length;
  if (totalQuestions <= 0 || markingConfig.maximumMarks <= 0) {
    return {
      id: `eval_${payload.session.id}`,
      ownerId: payload.session.ownerId,
      businessId: payload.session.businessId,
      assessmentId: payload.session.assessmentId,
      examSessionId: payload.session.id,
      bankVersion: payload.session.bankVersion,
      markingConfigVersion: markingConfig.markingConfigVersion,
      executionMode: payload.session.executionMode,
      totalQuestions: Math.max(0, totalQuestions),
      correctCount: 0,
      incorrectCount: 0,
      unansweredCount: Math.max(0, totalQuestions),
      timedOutCount: 0,
      markedCount: 0,
      maximumMarks: markingConfig.maximumMarks,
      marksObtained: 0,
      percentage: 0,
      qualifyingPercentage: markingConfig.qualifyingPercentage,
      performanceBand: 'NEEDS_IMPROVEMENT',
      qualificationStatus: 'EVALUATION_FAILED',
      startedAt: payload.session.startedAt,
      submittedAt: submittedAtIso,
      evaluatedAt: new Date().toISOString(),
      durationSeconds: 0,
      evaluationStatus: 'EVALUATION_FAILED',
      integrityStatus: 'UNDER_REVIEW',
      isPracticeOnly: true,
      topicResults: [],
    };
  }

  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let timedOutCount = 0;
  let markedCount = 0;
  let invalidData = false;

  const seenQ = new Set<string>();
  const topicBuckets = new Map<
    ExamTopicId,
    { total: number; attempted: number; correct: number; incorrect: number; unanswered: number }
  >();

  for (const q of questions) {
    if (seenQ.has(q.sessionQuestionId)) {
      invalidData = true;
      break;
    }
    seenQ.add(q.sessionQuestionId);

    const correctOptionId =
      syntheticAnswerKeys[q.questionCode] ?? syntheticAnswerKeys[q.sessionQuestionId];
    if (!correctOptionId) {
      invalidData = true;
      break;
    }

    const r = responses[q.sessionQuestionId];
    if (r?.timedOut) timedOutCount += 1;
    if (r?.markedForReview) markedCount += 1;

    const bucket = topicBuckets.get(q.topicId) ?? {
      total: 0,
      attempted: 0,
      correct: 0,
      incorrect: 0,
      unanswered: 0,
    };
    bucket.total += 1;

    const selected = r?.selectedOptionId?.trim() || null;
    if (!selected) {
      unansweredCount += 1;
      bucket.unanswered += 1;
    } else {
      const validOpt = q.options.some((o) => o.optionId === selected);
      if (!validOpt) {
        invalidData = true;
        break;
      }
      bucket.attempted += 1;
      if (selected === correctOptionId) {
        correctCount += 1;
        bucket.correct += 1;
      } else {
        incorrectCount += 1;
        bucket.incorrect += 1;
      }
    }

    topicBuckets.set(q.topicId, bucket);
  }

  const startedMs = payload.session.startedAt ? Date.parse(payload.session.startedAt) : NaN;
  const submittedMs = Date.parse(submittedAtIso);
  const durationSeconds =
    Number.isFinite(startedMs) && Number.isFinite(submittedMs)
      ? Math.max(0, Math.floor((submittedMs - startedMs) / 1000))
      : 0;

  if (invalidData || correctCount + incorrectCount + unansweredCount !== totalQuestions) {
    return {
      id: `eval_${payload.session.id}`,
      ownerId: payload.session.ownerId,
      businessId: payload.session.businessId,
      assessmentId: payload.session.assessmentId,
      examSessionId: payload.session.id,
      bankVersion: payload.session.bankVersion,
      markingConfigVersion: markingConfig.markingConfigVersion,
      executionMode: payload.session.executionMode,
      totalQuestions,
      correctCount: 0,
      incorrectCount: 0,
      unansweredCount: totalQuestions,
      timedOutCount,
      markedCount,
      maximumMarks: markingConfig.maximumMarks,
      marksObtained: 0,
      percentage: 0,
      qualifyingPercentage: markingConfig.qualifyingPercentage,
      performanceBand: 'NEEDS_IMPROVEMENT',
      qualificationStatus: 'UNDER_REVIEW',
      startedAt: payload.session.startedAt,
      submittedAt: submittedAtIso,
      evaluatedAt: new Date().toISOString(),
      durationSeconds,
      evaluationStatus: 'UNDER_REVIEW',
      integrityStatus: 'UNDER_REVIEW',
      isPracticeOnly: true,
      topicResults: [],
    };
  }

  // Exact percentage used for qualification before display rounding
  const exactPercentage = (correctCount / totalQuestions) * 100;
  const clampedExactPct = Math.max(0, Math.min(100, exactPercentage));
  const roundedPercentage = Math.round(clampedExactPct * 100) / 100;
  const marksObtained = Math.max(
    0,
    Math.min(
      markingConfig.maximumMarks,
      Math.round((clampedExactPct / 100) * markingConfig.maximumMarks * 100) / 100
    )
  );

  const topicResults: ExamTopicResult[] = Array.from(topicBuckets.entries())
    .map(([topicId, b]) => ({
      topicId,
      totalQuestions: b.total,
      attemptedCount: b.attempted,
      correctCount: b.correct,
      incorrectCount: b.incorrect,
      unansweredCount: b.unanswered,
      topicPercentage: Math.round((b.correct / b.total) * 100 * 100) / 100,
    }))
    .sort((a, b) => a.topicPercentage - b.topicPercentage || a.topicId.localeCompare(b.topicId));

  return {
    id: `eval_${payload.session.id}`,
    ownerId: payload.session.ownerId,
    businessId: payload.session.businessId,
    assessmentId: payload.session.assessmentId,
    examSessionId: payload.session.id,
    bankVersion: payload.session.bankVersion,
    markingConfigVersion: markingConfig.markingConfigVersion,
    executionMode: payload.session.executionMode,
    totalQuestions,
    correctCount,
    incorrectCount,
    unansweredCount,
    timedOutCount,
    markedCount,
    maximumMarks: markingConfig.maximumMarks,
    marksObtained,
    percentage: roundedPercentage,
    qualifyingPercentage: markingConfig.qualifyingPercentage,
    performanceBand: classifyPerformanceBand(clampedExactPct),
    qualificationStatus: classifyQualificationStatus(
      clampedExactPct,
      markingConfig.qualifyingPercentage
    ),
    startedAt: payload.session.startedAt,
    submittedAt: submittedAtIso,
    evaluatedAt: new Date().toISOString(),
    durationSeconds,
    evaluationStatus: 'EVALUATED',
    integrityStatus: 'PRACTICE_UNPROCTORED',
    isPracticeOnly: true,
    topicResults,
  };
}

/**
 * Selects up to 3 deterministic learning-recommendation topic IDs from weak
 * or unanswered topics in the candidate's result.
 */
export function selectPriorityRecommendationTopics(
  topicResults: ExamTopicResult[],
  maxCount: number = 3
): ExamTopicId[] {
  const weak = topicResults
    .filter((t) => t.incorrectCount > 0 || t.unansweredCount > 0)
    .sort(
      (a, b) =>
        a.topicPercentage - b.topicPercentage ||
        b.incorrectCount + b.unansweredCount - (a.incorrectCount + a.unansweredCount) ||
        a.topicId.localeCompare(b.topicId)
    );

  return weak.slice(0, maxCount).map((t) => t.topicId);
}
