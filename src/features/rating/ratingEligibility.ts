import type { ExamEvaluationResult } from '../../types/exam';
import { RATING_CONFIG_V1 } from './ratingConfig';
import type { RatingEligibilityStatus } from './ratingTypes';

export interface RatingEligibilityInput {
  examResult: ExamEvaluationResult | null | undefined;
  allowPracticeExam?: boolean;
  missingRequiredHygieneCount: number;
  criticalHygieneQuestionIds: string[];
  missingEvidenceCount: number;
  rejectedEvidenceCount: number;
  isOfflineProvisional: boolean;
  overallScore: number;
}

export interface RatingEligibilityDecision {
  status: RatingEligibilityStatus;
  certificateReady: boolean;
  missingRequirements: string[];
}

export function resolveRatingEligibility(
  input: RatingEligibilityInput
): RatingEligibilityDecision {
  const missingRequirements: string[] = [];

  if (!input.examResult || input.examResult.evaluationStatus !== 'EVALUATED') {
    missingRequirements.push('examination_required');
  } else if (input.examResult.isPracticeOnly && !input.allowPracticeExam) {
    missingRequirements.push('qualifying_examination_required');
  }

  if (input.missingRequiredHygieneCount > 0) {
    missingRequirements.push('hygiene_questionnaire_incomplete');
  }

  if (input.missingEvidenceCount > 0) {
    missingRequirements.push('premises_evidence_incomplete');
  }

  if (missingRequirements.length > 0) {
    return {
      status: 'INCOMPLETE',
      certificateReady: false,
      missingRequirements,
    };
  }

  const exam = input.examResult!;
  // Confirmed exam invalidation or failed qualifying exam cannot qualify
  if (
    exam.qualificationStatus === 'EVALUATION_FAILED' ||
    exam.qualificationStatus === 'NEEDS_IMPROVEMENT'
  ) {
    return {
      status: 'NOT_QUALIFIED',
      certificateReady: false,
      missingRequirements: [],
    };
  }

  // Pending integrity review, critical unsafe hygiene answers, or rejected evidence -> UNDER_REVIEW
  if (
    exam.qualificationStatus === 'UNDER_REVIEW' ||
    exam.integrityStatus === 'UNDER_REVIEW' ||
    input.criticalHygieneQuestionIds.length > 0 ||
    input.rejectedEvidenceCount > 0
  ) {
    return {
      status: 'UNDER_REVIEW',
      certificateReady: false,
      missingRequirements: [],
    };
  }

  if (input.overallScore < RATING_CONFIG_V1.qualifyingMinimumScore) {
    return {
      status: 'NOT_QUALIFIED',
      certificateReady: false,
      missingRequirements: [],
    };
  }

  if (input.isOfflineProvisional) {
    return {
      status: 'PROVISIONAL',
      certificateReady: false,
      missingRequirements: [],
    };
  }

  return {
    status: 'QUALIFIED',
    certificateReady: !exam.isPracticeOnly,
    missingRequirements: [],
  };
}
