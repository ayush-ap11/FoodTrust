export type RatingVersion = 'FOODTRUST_RATING_V1';

export type RatingEligibilityStatus =
  | 'INCOMPLETE'
  | 'CALCULATING'
  | 'PROVISIONAL'
  | 'UNDER_REVIEW'
  | 'QUALIFIED'
  | 'NOT_QUALIFIED'
  | 'SUPERSEDED'
  | 'REVOKED';

export type StarRatingValue = 0 | 1 | 2 | 3 | 4 | 5;

export interface RatingComponentScore {
  score: number;
  maxScore: number;
  percentage: number;
  verified: boolean;
  details: Record<string, string | number | boolean | null>;
}

export interface RatingRecommendationItem {
  id: string;
  category: 'examination' | 'hygiene' | 'evidence' | 'registration';
  priority: 'critical' | 'high' | 'medium';
  recommendationKey: string;
}

export interface FoodTrustRatingSnapshot {
  id: string;
  ownerId: string;
  businessId: string;
  assessmentId: string | null;
  examAttemptId: string | null;
  ratingVersion: RatingVersion;
  examinationScore: number;
  hygieneScore: number;
  evidenceScore: number;
  registrationScore: number;
  rawOverallScore: number;
  overallScore: number;
  starRating: StarRatingValue;
  eligibilityStatus: RatingEligibilityStatus;
  sourceRevision: string;
  isOfflineProvisional: boolean;
  isDemoFixture: boolean;
  isStale: boolean;
  certificateReady: boolean;
  breakdown: {
    examination: RatingComponentScore;
    hygiene: RatingComponentScore;
    evidence: RatingComponentScore;
    registration: RatingComponentScore;
  };
  criticalHygieneQuestionIds: string[];
  missingRequirements: string[];
  recommendations: RatingRecommendationItem[];
  calculatedAt: string;
  createdAt: string;
}
