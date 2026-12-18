import type { RatingVersion, StarRatingValue } from './ratingTypes';

export const FOODTRUST_RATING_VERSION: RatingVersion = 'FOODTRUST_RATING_V1';

export const RATING_WEIGHTS = {
  examination: 50,
  hygiene: 25,
  evidence: 15,
  registration: 10,
} as const;

export const REGISTRATION_SUB_WEIGHTS = {
  fssaiVerified: 7,
  trainingVerified: 3,
} as const;

export const RATING_CONFIG_V1 = {
  version: FOODTRUST_RATING_VERSION,
  weights: RATING_WEIGHTS,
  registrationSubWeights: REGISTRATION_SUB_WEIGHTS,
  maximumScore: 100,
  qualifyingMinimumScore: 50,
  /** Prototype submission credit for uploaded/captured premises photos (0..1). */
  evidenceSubmittedPrototypeFactor: 1.0,
  /** Verified premises photos always receive full credit. */
  evidenceVerifiedFactor: 1.0,
  /** Risk-level weights for applicable hygiene questionnaire items. */
  hygieneQuestionWeights: {
    high: 2,
    medium: 1.5,
    low: 1,
  },
} as const;

/**
 * Star thresholds evaluated in exact integer hundredths to prevent
 * floating-point boundary errors (e.g. 59.99 -> 1 star, 60.00 -> 2 stars).
 */
export const STAR_THRESHOLDS_HUNDREDTHS: readonly {
  minHundredths: number;
  stars: StarRatingValue;
}[] = [
  { minHundredths: 9000, stars: 5 },
  { minHundredths: 8000, stars: 4 },
  { minHundredths: 7000, stars: 3 },
  { minHundredths: 6000, stars: 2 },
  { minHundredths: 5000, stars: 1 },
  { minHundredths: 0, stars: 0 },
];
