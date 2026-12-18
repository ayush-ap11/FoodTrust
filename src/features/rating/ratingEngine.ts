import type { ExamEvaluationResult } from '../../types/exam';
import type {
  PhotoEvidence,
  PhotoRequirementDefinition,
  RequirementState,
} from '../../types/premises';
import type { RegistrationRecord, StoredDocumentMeta } from '../../types/registration';
import { PREMISES_REQUIREMENT_CONFIG_VERSION } from '../../utils/premisesChecklist';
import {
  generateRecommendations,
  RISK_OPTIONS_BY_QUESTION,
} from '../assessment/services/recommendationService';
import type {
  QuestionAnswer,
  QuestionDefinition,
} from '../assessment/types/assessment';
import { buildPriorityRatingRecommendations } from './ratingBreakdown';
import {
  RATING_CONFIG_V1,
  STAR_THRESHOLDS_HUNDREDTHS,
} from './ratingConfig';
import { resolveRatingEligibility } from './ratingEligibility';
import type {
  FoodTrustRatingSnapshot,
  RatingComponentScore,
  StarRatingValue,
} from './ratingTypes';

/**
 * Truncates/rounds deterministically to 2 decimal places WITHOUT rounding
 * upward across a star boundary (e.g. 89.996 -> 89.99, never 90.00).
 */
export function truncateToTwoDecimals(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.min(100, Math.max(0, value));
  return Math.floor(clamped * 100 + 1e-9) / 100;
}

export function roundScoreTwoDecimals(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function computeStarRating(score: number): StarRatingValue {
  if (!Number.isFinite(score) || score <= 0) return 0;
  const hundredths = Math.floor(Math.min(100, Math.max(0, score)) * 100 + 1e-9);
  for (const tier of STAR_THRESHOLDS_HUNDREDTHS) {
    if (hundredths >= tier.minHundredths) {
      return tier.stars;
    }
  }
  return 0;
}

/**
 * Prototype indicative progress scale for incomplete, practice, or provisional
 * assessments (never used for finalized ratings or certificate issuance):
 * 0 = 0, (0..20] = 1, (20..40] = 2, (40..60] = 3, (60..80] = 4, (80..100] = 5.
 */
export function computeIndicativeProgressStars(score: number): StarRatingValue {
  if (!Number.isFinite(score) || score <= 0) return 0;
  const clamped = Math.min(100, Math.max(0, score));
  if (clamped <= 20) return 1;
  if (clamped <= 40) return 2;
  if (clamped <= 60) return 3;
  if (clamped <= 80) return 4;
  return 5;
}

export function scoreExaminationComponent(
  examResult: ExamEvaluationResult | null | undefined,
  options?: { allowPracticeExam?: boolean }
): RatingComponentScore {
  const maxScore = RATING_CONFIG_V1.weights.examination;
  if (
    !examResult ||
    examResult.evaluationStatus !== 'EVALUATED' ||
    examResult.maximumMarks <= 0 ||
    (examResult.isPracticeOnly && !options?.allowPracticeExam)
  ) {
    return {
      score: 0,
      maxScore,
      percentage: 0,
      verified: false,
      details: {
        eligible: false,
        isPracticeOnly: examResult?.isPracticeOnly ?? false,
        examSessionId: examResult?.examSessionId ?? null,
      },
    };
  }

  const rawPct = (examResult.marksObtained / examResult.maximumMarks) * 100;
  const clampedPct = Math.min(100, Math.max(0, rawPct));
  const weighted = truncateToTwoDecimals((clampedPct * maxScore) / 100);

  return {
    score: weighted,
    maxScore,
    percentage: truncateToTwoDecimals(clampedPct),
    verified: !examResult.isPracticeOnly,
    details: {
      eligible: true,
      isPracticeOnly: examResult.isPracticeOnly,
      examSessionId: examResult.examSessionId,
      marksObtained: examResult.marksObtained,
      maximumMarks: examResult.maximumMarks,
    },
  };
}

export function scoreHygieneComponent(params: {
  applicableQuestions: QuestionDefinition[];
  answers: Record<string, QuestionAnswer>;
}): {
  component: RatingComponentScore;
  missingRequiredQuestionIds: string[];
  criticalUnsafeQuestionIds: string[];
} {
  const maxScore = RATING_CONFIG_V1.weights.hygiene;
  let earnedPoints = 0;
  let maxPoints = 0;
  const missingRequiredQuestionIds: string[] = [];
  const criticalUnsafeQuestionIds: string[] = [];
  let answeredCount = 0;
  let notApplicableCount = 0;

  for (const q of params.applicableQuestions) {
    const ans = params.answers[q.id];
    const selected = ans?.selectedOptionIds ?? [];

    if (selected.includes('not_applicable')) {
      notApplicableCount++;
      continue;
    }

    const weight = RATING_CONFIG_V1.hygieneQuestionWeights[q.riskLevel] ?? 1;
    maxPoints += weight;

    if (selected.length === 0) {
      if (q.required) {
        missingRequiredQuestionIds.push(q.id);
      }
      continue;
    }

    answeredCount++;
    const rule = RISK_OPTIONS_BY_QUESTION[q.id];
    const hasRiskAnswer = rule
      ? selected.some((id) => rule.badOptions.includes(id))
      : false;

    if (!hasRiskAnswer) {
      earnedPoints += weight;
    } else if (rule?.group === 'needs_attention') {
      criticalUnsafeQuestionIds.push(q.id);
    } else {
      // Partial credit when a non-critical improvement item is mixed with safe options
      const safeSelections = selected.filter((id) => !rule?.badOptions.includes(id));
      if (safeSelections.length > 0) {
        earnedPoints += weight * 0.5;
      }
    }
  }

  const ratio = maxPoints > 0 ? Math.min(1, Math.max(0, earnedPoints / maxPoints)) : 0;
  const score = truncateToTwoDecimals(ratio * maxScore);

  return {
    component: {
      score,
      maxScore,
      percentage: truncateToTwoDecimals(ratio * 100),
      // Hygiene answers are self-declared unless independently audited
      verified: false,
      details: {
        answeredCount,
        notApplicableCount,
        missingRequiredCount: missingRequiredQuestionIds.length,
        criticalUnsafeCount: criticalUnsafeQuestionIds.length,
      },
    },
    missingRequiredQuestionIds,
    criticalUnsafeQuestionIds,
  };
}

export function scoreEvidenceComponent(params: {
  requirements: PhotoRequirementDefinition[];
  requirementStates: Record<string, RequirementState>;
  photos: PhotoEvidence[];
}): {
  component: RatingComponentScore;
  missingCount: number;
  rejectedCount: number;
  submittedCount: number;
  verifiedCount: number;
} {
  const maxScore = RATING_CONFIG_V1.weights.evidence;
  let earned = 0;
  let applicableCount = 0;
  let missingCount = 0;
  let rejectedCount = 0;
  let submittedCount = 0;
  const verifiedCount = 0; // Independent photo verification belongs to admin review

  for (const req of params.requirements) {
    const state = params.requirementStates[req.id];
    const isOptional = req.level !== 'required';
    const photo = params.photos.find(
      (p) => p.requirementId === req.id || (state?.photoId && p.id === state.photoId)
    );

    const isRejected =
      state?.status === 'needs_retake' ||
      photo?.evidenceStatus === 'NEEDS_REVIEW' ||
      photo?.evidenceStatus === 'DUPLICATE_FLAGGED';

    // Optional photographs never contribute to denominator or bonus marks,
    // but quality/review flags on any uploaded evidence still trigger review.
    if (isOptional) {
      if (isRejected) {
        rejectedCount++;
      }
      continue;
    }

    if (state?.status === 'not_applicable') {
      continue;
    }

    if (isRejected) {
      applicableCount++;
      rejectedCount++;
      continue;
    }

    if (
      (state?.status === 'captured' || state?.status === 'location_unavailable') &&
      photo &&
      photo.localFileReference !== ''
    ) {
      applicableCount++;
      submittedCount++;
      earned += RATING_CONFIG_V1.evidenceSubmittedPrototypeFactor;
      continue;
    }

    applicableCount++;
    missingCount++;
  }

  const ratio =
    applicableCount > 0 ? Math.min(1, Math.max(0, earned / applicableCount)) : 0;
  const score = truncateToTwoDecimals(ratio * maxScore);

  return {
    component: {
      score,
      maxScore,
      percentage: truncateToTwoDecimals(ratio * 100),
      verified: false,
      details: {
        applicableCount,
        submittedCount,
        verifiedCount,
        missingCount,
        rejectedCount,
      },
    },
    missingCount,
    rejectedCount,
    submittedCount,
    verifiedCount,
  };
}

export function scoreRegistrationComponent(params: {
  registration: RegistrationRecord | null | undefined;
  documents: StoredDocumentMeta[];
}): {
  component: RatingComponentScore;
  hasRegistration: boolean;
  hasTraining: boolean;
} {
  const maxScore = RATING_CONFIG_V1.weights.registration;
  const fssaiMax = RATING_CONFIG_V1.registrationSubWeights.fssaiVerified;
  const trainingMax = RATING_CONFIG_V1.registrationSubWeights.trainingVerified;

  const reg = params.registration;
  const fssaiDoc = params.documents.find(
    (d) =>
      d.category === 'fssai_certificate' ||
      d.category === 'street_vendor_certificate'
  );
  const trainingDoc = params.documents.find((d) => d.category === 'fostac_certificate');

  const isFssaiVerified =
    reg?.verificationStatus === 'VERIFIED' || fssaiDoc?.verificationStatus === 'VERIFIED';
  const isTrainingVerified = trainingDoc?.verificationStatus === 'VERIFIED';

  const fssaiScore = isFssaiVerified ? fssaiMax : 0;
  const trainingScore = isTrainingVerified ? trainingMax : 0;
  const total = truncateToTwoDecimals(fssaiScore + trainingScore);

  const hasRegistrationDeclared = Boolean(
    reg &&
      reg.registrationType !== 'NOT_REGISTERED' &&
      reg.registrationType !== 'UNKNOWN'
  );
  const hasTrainingSubmitted = Boolean(trainingDoc || reg?.fostacTraining?.wantsToAddCertificate);

  return {
    component: {
      score: total,
      maxScore,
      percentage: truncateToTwoDecimals((total / maxScore) * 100),
      verified: isFssaiVerified && isTrainingVerified,
      details: {
        registrationType: reg?.registrationType ?? 'UNKNOWN',
        verificationStatus: reg?.verificationStatus ?? 'NOT_PROVIDED',
        fssaiVerified: isFssaiVerified,
        trainingVerified: isTrainingVerified,
        fssaiScore,
        trainingScore,
      },
    },
    hasRegistration: hasRegistrationDeclared,
    hasTraining: hasTrainingSubmitted,
  };
}

export function computeSourceRevision(params: {
  examSessionId: string | null;
  examEvaluatedAt: string | null;
  hygieneUpdatedAt: string | null;
  premisesUpdatedAt: string | null;
  registrationUpdatedAt: string | null;
}): string {
  return [
    RATING_CONFIG_V1.version,
    PREMISES_REQUIREMENT_CONFIG_VERSION,
    params.examSessionId ?? 'none',
    params.examEvaluatedAt ?? 'none',
    params.hygieneUpdatedAt ?? 'none',
    params.premisesUpdatedAt ?? 'none',
    params.registrationUpdatedAt ?? 'none',
  ].join('|');
}

export function calculateFoodTrustRating(params: {
  ownerId: string;
  businessId: string;
  assessmentId: string | null;
  examResult: ExamEvaluationResult | null | undefined;
  applicableQuestions: QuestionDefinition[];
  answers: Record<string, QuestionAnswer>;
  premisesRequirements: PhotoRequirementDefinition[];
  requirementStates: Record<string, RequirementState>;
  photos: PhotoEvidence[];
  registration: RegistrationRecord | null | undefined;
  documents: StoredDocumentMeta[];
  hygieneUpdatedAt?: string | null;
  premisesUpdatedAt?: string | null;
  isOfflineProvisional?: boolean;
  allowPracticeExam?: boolean;
  isDemoFixture?: boolean;
  nowIso?: string;
}): FoodTrustRatingSnapshot {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const examScore = scoreExaminationComponent(params.examResult, {
    allowPracticeExam: params.allowPracticeExam,
  });
  const hygieneEval = scoreHygieneComponent({
    applicableQuestions: params.applicableQuestions,
    answers: params.answers,
  });
  const evidenceEval = scoreEvidenceComponent({
    requirements: params.premisesRequirements,
    requirementStates: params.requirementStates,
    photos: params.photos,
  });
  const registrationEval = scoreRegistrationComponent({
    registration: params.registration,
    documents: params.documents,
  });

  const rawSum =
    examScore.score +
    hygieneEval.component.score +
    evidenceEval.component.score +
    registrationEval.component.score;
  const overallScore = truncateToTwoDecimals(rawSum);

  const eligibility = resolveRatingEligibility({
    examResult: params.examResult,
    allowPracticeExam: params.allowPracticeExam,
    missingRequiredHygieneCount: hygieneEval.missingRequiredQuestionIds.length,
    criticalHygieneQuestionIds: hygieneEval.criticalUnsafeQuestionIds,
    missingEvidenceCount: evidenceEval.missingCount,
    rejectedEvidenceCount: evidenceEval.rejectedCount,
    isOfflineProvisional: Boolean(params.isOfflineProvisional),
    overallScore,
  });

  // Indicative star rating is always derived deterministically from overallScore
  // (certificateReady remains strictly gated by eligibility.certificateReady).
  const starRating: StarRatingValue = computeStarRating(overallScore);

  const hygieneRecs = generateRecommendations({
    applicableQuestions: params.applicableQuestions,
    answers: params.answers,
    photos: params.photos,
  }).map((r) => r.id);

  const recommendations = buildPriorityRatingRecommendations({
    examination: examScore,
    hygiene: hygieneEval.component,
    evidence: evidenceEval.component,
    registration: registrationEval.component,
    criticalHygieneQuestionIds: hygieneEval.criticalUnsafeQuestionIds,
    hygieneRecommendationIds: hygieneRecs,
    hasTrainingCertificate: registrationEval.hasTraining,
    hasRegistration: registrationEval.hasRegistration,
  });

  const sourceRevision = computeSourceRevision({
    examSessionId: params.examResult?.examSessionId ?? null,
    examEvaluatedAt: params.examResult?.evaluatedAt ?? null,
    hygieneUpdatedAt: params.hygieneUpdatedAt ?? null,
    premisesUpdatedAt: params.premisesUpdatedAt ?? null,
    registrationUpdatedAt: params.registration?.updatedAt ?? null,
  });

  return {
    id: `rating_${params.businessId}_${Date.now()}`,
    ownerId: params.ownerId,
    businessId: params.businessId,
    assessmentId: params.assessmentId,
    examAttemptId: params.examResult?.examSessionId ?? null,
    ratingVersion: RATING_CONFIG_V1.version,
    examinationScore: examScore.score,
    hygieneScore: hygieneEval.component.score,
    evidenceScore: evidenceEval.component.score,
    registrationScore: registrationEval.component.score,
    rawOverallScore: roundScoreTwoDecimals(rawSum),
    overallScore,
    starRating,
    eligibilityStatus: eligibility.status,
    sourceRevision,
    isOfflineProvisional: Boolean(params.isOfflineProvisional),
    isDemoFixture: Boolean(params.isDemoFixture),
    isStale: false,
    certificateReady: eligibility.certificateReady,
    breakdown: {
      examination: examScore,
      hygiene: hygieneEval.component,
      evidence: evidenceEval.component,
      registration: registrationEval.component,
    },
    criticalHygieneQuestionIds: hygieneEval.criticalUnsafeQuestionIds,
    missingRequirements: eligibility.missingRequirements,
    recommendations,
    calculatedAt: nowIso,
    createdAt: nowIso,
  };
}
