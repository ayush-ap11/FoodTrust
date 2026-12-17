import type {
  ExamCandidateResponse,
  ExamNavigationMode,
  ExamResponseSyncStatus,
  ExamSessionQuestionItem,
} from '../../types/exam';

export type ExamReviewFilter = 'all' | 'pending' | 'marked' | 'unanswered';

export interface IndexedExamQuestion {
  question: ExamSessionQuestionItem;
  originalIndex: number;
}

export type PrimaryExamActionType =
  | 'next'
  | 'next_pending'
  | 'confirm_and_next'
  | 'confirm_and_submit'
  | 'review_answers'
  | 'submit_exam';

export interface PrimaryExamAction {
  type: PrimaryExamActionType;
  targetIndex: number | null;
}

export function isQuestionLocked(
  question: ExamSessionQuestionItem | null | undefined,
  responses: Record<string, ExamCandidateResponse>,
  sessionFrozen: boolean = false
): boolean {
  if (sessionFrozen || !question) return sessionFrozen;
  const r = responses[question.sessionQuestionId];
  return Boolean(r?.locked || r?.timedOut);
}

export function canReviewQuestion(
  question: ExamSessionQuestionItem | null | undefined,
  responses: Record<string, ExamCandidateResponse>,
  sessionFrozen: boolean = false
): boolean {
  if (!question || sessionFrozen) return false;
  return !isQuestionLocked(question, responses, sessionFrozen);
}

export function isQuestionPending(
  question: ExamSessionQuestionItem,
  responses: Record<string, ExamCandidateResponse>,
  sessionFrozen: boolean = false
): boolean {
  if (isQuestionLocked(question, responses, sessionFrozen)) return false;
  const r = responses[question.sessionQuestionId];
  const isAnswered = Boolean(r?.selectedOptionId);
  const isMarked = Boolean(r?.markedForReview);
  return !isAnswered || isMarked;
}

export function getPendingQuestions(
  questions: ExamSessionQuestionItem[],
  responses: Record<string, ExamCandidateResponse>,
  sessionFrozen: boolean = false
): IndexedExamQuestion[] {
  const seen = new Set<string>();
  const pending: IndexedExamQuestion[] = [];
  questions.forEach((question, originalIndex) => {
    if (seen.has(question.sessionQuestionId)) return;
    seen.add(question.sessionQuestionId);
    if (isQuestionPending(question, responses, sessionFrozen)) {
      pending.push({ question, originalIndex });
    }
  });
  return pending;
}

export function getRemainingPendingCount(
  questions: ExamSessionQuestionItem[],
  responses: Record<string, ExamCandidateResponse>,
  sessionFrozen: boolean = false
): number {
  return getPendingQuestions(questions, responses, sessionFrozen).length;
}

/**
 * Returns the next actionable pending question after `currentIndex`,
 * wrapping around to earlier pending questions if none remain after `currentIndex`.
 * Never returns `currentIndex` itself.
 */
export function getNextPendingQuestion(
  questions: ExamSessionQuestionItem[],
  responses: Record<string, ExamCandidateResponse>,
  currentIndex: number,
  sessionFrozen: boolean = false
): IndexedExamQuestion | null {
  const pending = getPendingQuestions(questions, responses, sessionFrozen).filter(
    (item) => item.originalIndex !== currentIndex
  );
  if (pending.length === 0) return null;
  const after = pending.find((item) => item.originalIndex > currentIndex);
  return after ?? pending[0];
}

export function getPreviousPendingQuestion(
  questions: ExamSessionQuestionItem[],
  responses: Record<string, ExamCandidateResponse>,
  currentIndex: number,
  sessionFrozen: boolean = false
): IndexedExamQuestion | null {
  const pending = getPendingQuestions(questions, responses, sessionFrozen).filter(
    (item) => item.originalIndex !== currentIndex
  );
  if (pending.length === 0) return null;
  const before = [...pending]
    .reverse()
    .find((item) => item.originalIndex < currentIndex);
  return before ?? pending[pending.length - 1];
}

export function getPrimaryExamAction(params: {
  questions: ExamSessionQuestionItem[];
  responses: Record<string, ExamCandidateResponse>;
  currentIndex: number;
  navigationMode: ExamNavigationMode;
  sessionFrozen?: boolean;
}): PrimaryExamAction {
  const {
    questions,
    responses,
    currentIndex,
    navigationMode,
    sessionFrozen = false,
  } = params;

  if (sessionFrozen || questions.length === 0) {
    return { type: 'submit_exam', targetIndex: null };
  }

  const currentQuestion = questions[currentIndex];
  const currentResp = currentQuestion
    ? responses[currentQuestion.sessionQuestionId]
    : undefined;
  const currentAnswered = Boolean(currentResp?.selectedOptionId);
  const currentMarked = Boolean(currentResp?.markedForReview);
  const currentLocked = isQuestionLocked(currentQuestion, responses, sessionFrozen);

  const otherPending = getNextPendingQuestion(
    questions,
    responses,
    currentIndex,
    sessionFrozen
  );

  if (navigationMode === 'pending_review') {
    if (!otherPending) {
      if (currentAnswered && currentMarked && !currentLocked) {
        return { type: 'confirm_and_submit', targetIndex: null };
      }
      if (currentAnswered || currentLocked) {
        return { type: 'submit_exam', targetIndex: null };
      }
      return { type: 'review_answers', targetIndex: null };
    }

    if (currentAnswered && currentMarked && !currentLocked) {
      return {
        type: 'confirm_and_next',
        targetIndex: otherPending.originalIndex,
      };
    }

    return {
      type: 'next_pending',
      targetIndex: otherPending.originalIndex,
    };
  }

  // Normal examination pass:
  // If no other pending questions remain anywhere in the exam and the current question is resolved,
  // immediately promote the primary action to Submit Exam (regardless of currentIndex).
  if (!otherPending) {
    if ((currentAnswered && !currentMarked) || currentLocked) {
      return { type: 'submit_exam', targetIndex: null };
    }
    if (currentAnswered && currentMarked && !currentLocked) {
      return { type: 'confirm_and_submit', targetIndex: null };
    }
  }

  if (currentIndex < questions.length - 1) {
    return { type: 'next', targetIndex: currentIndex + 1 };
  }

  // At the final index in normal mode with other pending questions remaining
  return { type: 'review_answers', targetIndex: null };
}

export function computeExamCounts(
  questions: ExamSessionQuestionItem[],
  responses: Record<string, ExamCandidateResponse>
): {
  total: number;
  answered: number;
  unanswered: number;
  marked: number;
  locked: number;
  pendingUnique: number;
} {
  let answered = 0;
  let marked = 0;
  let locked = 0;
  let pendingUnique = 0;

  for (const q of questions) {
    const r = responses[q.sessionQuestionId];
    const isAns = Boolean(r?.selectedOptionId);
    const isMrk = Boolean(r?.markedForReview);
    const isLck = Boolean(r?.locked || r?.timedOut);
    if (isAns) answered += 1;
    if (isMrk) marked += 1;
    if (isLck) locked += 1;
    if (!isLck && (!isAns || isMrk)) pendingUnique += 1;
  }

  return {
    total: questions.length,
    answered,
    unanswered: Math.max(0, questions.length - answered),
    marked,
    locked,
    pendingUnique,
  };
}

export function applyOptionSelection(params: {
  responses: Record<string, ExamCandidateResponse>;
  sessionQuestionId: string;
  selectedOptionId: string | null;
  clearMarkOnAnswerChange?: boolean;
  nowIso?: string;
}): {
  nextResponses: Record<string, ExamCandidateResponse>;
  updated: ExamCandidateResponse;
} {
  const existing = params.responses[params.sessionQuestionId];
  if (existing?.locked || existing?.timedOut) {
    return {
      nextResponses: params.responses,
      updated: existing,
    };
  }

  const nextRevision = (existing?.revision ?? 0) + 1;
  const answerChanged =
    params.selectedOptionId !== null &&
    params.selectedOptionId !== (existing?.selectedOptionId ?? null);
  const nextMarked =
    params.clearMarkOnAnswerChange && answerChanged
      ? false
      : existing?.markedForReview ?? false;

  const updated: ExamCandidateResponse = {
    sessionQuestionId: params.sessionQuestionId,
    selectedOptionId: params.selectedOptionId,
    markedForReview: nextMarked,
    revision: nextRevision,
    syncStatus: 'saved_locally',
    updatedAt: params.nowIso ?? new Date().toISOString(),
    timeSpentSeconds: existing?.timeSpentSeconds ?? 0,
    timedOut: existing?.timedOut ?? false,
    locked: existing?.locked ?? false,
  };
  return {
    nextResponses: {
      ...params.responses,
      [params.sessionQuestionId]: updated,
    },
    updated,
  };
}

export function applyReviewToggle(params: {
  responses: Record<string, ExamCandidateResponse>;
  sessionQuestionId: string;
  forceValue?: boolean;
  nowIso?: string;
}): {
  nextResponses: Record<string, ExamCandidateResponse>;
  updated: ExamCandidateResponse;
} {
  const existing = params.responses[params.sessionQuestionId];
  if (existing?.locked || existing?.timedOut) {
    return {
      nextResponses: params.responses,
      updated: existing,
    };
  }

  const nextRevision = (existing?.revision ?? 0) + 1;
  const nextMarked =
    typeof params.forceValue === 'boolean'
      ? params.forceValue
      : !(existing?.markedForReview ?? false);

  const updated: ExamCandidateResponse = {
    sessionQuestionId: params.sessionQuestionId,
    selectedOptionId: existing?.selectedOptionId ?? null,
    markedForReview: nextMarked,
    revision: nextRevision,
    syncStatus: 'saved_locally',
    updatedAt: params.nowIso ?? new Date().toISOString(),
    timeSpentSeconds: existing?.timeSpentSeconds ?? 0,
    timedOut: existing?.timedOut ?? false,
    locked: existing?.locked ?? false,
  };
  return {
    nextResponses: {
      ...params.responses,
      [params.sessionQuestionId]: updated,
    },
    updated,
  };
}

export function applyQuestionTimeTick(params: {
  responses: Record<string, ExamCandidateResponse>;
  sessionQuestionId: string;
  elapsedDeltaSeconds: number;
  questionDurationSeconds: number;
  lockOnExpiry?: boolean;
  nowIso?: string;
}): {
  nextResponses: Record<string, ExamCandidateResponse>;
  updated: ExamCandidateResponse;
  justExpired: boolean;
} {
  const existing = params.responses[params.sessionQuestionId];
  if (existing?.locked || existing?.timedOut) {
    return {
      nextResponses: params.responses,
      updated: existing,
      justExpired: false,
    };
  }

  const prevSpent = existing?.timeSpentSeconds ?? 0;
  const nextSpent = Math.min(
    params.questionDurationSeconds,
    Math.max(0, prevSpent + Math.max(0, params.elapsedDeltaSeconds))
  );
  const expired = nextSpent >= params.questionDurationSeconds;
  const shouldLock = expired && (params.lockOnExpiry ?? true);

  const updated: ExamCandidateResponse = {
    sessionQuestionId: params.sessionQuestionId,
    selectedOptionId: existing?.selectedOptionId ?? null,
    markedForReview: existing?.markedForReview ?? false,
    revision: existing?.revision ?? 0,
    syncStatus: existing?.syncStatus ?? 'saved_locally',
    updatedAt: params.nowIso ?? new Date().toISOString(),
    timeSpentSeconds: nextSpent,
    timedOut: expired,
    locked: shouldLock,
  };

  return {
    nextResponses: {
      ...params.responses,
      [params.sessionQuestionId]: updated,
    },
    updated,
    justExpired: expired,
  };
}

export function updateResponseSyncStatus(params: {
  responses: Record<string, ExamCandidateResponse>;
  sessionQuestionId: string;
  revision: number;
  syncStatus: ExamResponseSyncStatus;
}): Record<string, ExamCandidateResponse> {
  const current = params.responses[params.sessionQuestionId];
  // Never let an older revision overwrite a newer local edit's sync status
  if (!current || current.revision !== params.revision) {
    return params.responses;
  }
  return {
    ...params.responses,
    [params.sessionQuestionId]: {
      ...current,
      syncStatus: params.syncStatus,
    },
  };
}

export function filterReviewQuestions(
  questions: ExamSessionQuestionItem[],
  responses: Record<string, ExamCandidateResponse>,
  filter: ExamReviewFilter
): IndexedExamQuestion[] {
  const out: IndexedExamQuestion[] = [];
  questions.forEach((question, originalIndex) => {
    const r = responses[question.sessionQuestionId];
    const isAnswered = Boolean(r?.selectedOptionId);
    const isMarked = Boolean(r?.markedForReview);
    const isLocked = Boolean(r?.locked || r?.timedOut);
    if (filter === 'all') {
      out.push({ question, originalIndex });
    } else if (filter === 'pending' && !isLocked && (!isAnswered || isMarked)) {
      out.push({ question, originalIndex });
    } else if (filter === 'unanswered' && !isAnswered) {
      out.push({ question, originalIndex });
    } else if (filter === 'marked' && isMarked) {
      out.push({ question, originalIndex });
    }
  });
  return out;
}
