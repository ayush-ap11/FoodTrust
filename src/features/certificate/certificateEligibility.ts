import type { FoodTrustRatingSnapshot } from '../rating/ratingTypes';
import type { CertificateEligibilityResult } from './certificateTypes';

/**
 * Evaluates whether a FoodTrustRatingSnapshot can generate a finalized
 * official certificate or only a clearly-labelled DEMO/completion certificate.
 */
export function evaluateCertificateEligibility(
  rating: FoodTrustRatingSnapshot | null | undefined,
  options?: { allowDemoMode?: boolean; hasCompletedExam?: boolean }
): CertificateEligibilityResult {
  const allowDemo = Boolean(options?.allowDemoMode);
  const hasCompletedExam = Boolean(options?.hasCompletedExam);

  if (!rating) {
    return {
      eligible: false,
      isDemoAllowed: false,
      reasonCode: 'RATING_MISSING',
    };
  }

  if (rating.isStale || rating.eligibilityStatus === 'SUPERSEDED') {
    return {
      eligible: false,
      isDemoAllowed: false,
      reasonCode: 'RATING_SUPERSEDED',
    };
  }

  if (rating.eligibilityStatus === 'REVOKED') {
    return {
      eligible: false,
      isDemoAllowed: false,
      reasonCode: 'RATING_REVOKED',
    };
  }

  if (rating.eligibilityStatus === 'INCOMPLETE') {
    return {
      eligible: false,
      isDemoAllowed: allowDemo && hasCompletedExam,
      reasonCode: 'RATING_INCOMPLETE',
    };
  }

  if (rating.eligibilityStatus === 'UNDER_REVIEW') {
    return {
      eligible: false,
      isDemoAllowed: allowDemo && hasCompletedExam,
      reasonCode: 'RATING_UNDER_REVIEW',
    };
  }

  if (rating.eligibilityStatus === 'NOT_QUALIFIED') {
    return {
      eligible: false,
      isDemoAllowed: allowDemo && hasCompletedExam,
      reasonCode: 'RATING_NOT_QUALIFIED',
    };
  }

  if (rating.starRating < 1 || rating.starRating > 5) {
    return {
      eligible: false,
      isDemoAllowed: allowDemo && hasCompletedExam,
      reasonCode: 'STAR_RATING_ZERO',
    };
  }

  if (rating.isDemoFixture) {
    return {
      eligible: false,
      isDemoAllowed: allowDemo,
      reasonCode: 'PRACTICE_EXAM_ONLY',
    };
  }

  if (rating.isOfflineProvisional || rating.eligibilityStatus === 'PROVISIONAL') {
    return {
      eligible: false,
      isDemoAllowed: allowDemo,
      reasonCode: 'PROVISIONAL_OFFLINE',
    };
  }

  if (rating.certificateReady && rating.eligibilityStatus === 'QUALIFIED') {
    return {
      eligible: true,
      isDemoAllowed: true,
      reasonCode: 'ELIGIBLE',
    };
  }

  return {
    eligible: false,
    isDemoAllowed: allowDemo,
    reasonCode: 'DEMO_PROVISIONAL_ONLY',
  };
}
