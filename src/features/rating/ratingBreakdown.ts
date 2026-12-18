import type { RatingComponentScore, RatingRecommendationItem } from './ratingTypes';

export function buildPriorityRatingRecommendations(params: {
  examination: RatingComponentScore;
  hygiene: RatingComponentScore;
  evidence: RatingComponentScore;
  registration: RatingComponentScore;
  criticalHygieneQuestionIds: string[];
  hygieneRecommendationIds: string[];
  hasTrainingCertificate: boolean;
  hasRegistration: boolean;
}): RatingRecommendationItem[] {
  const items: RatingRecommendationItem[] = [];
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();

  const push = (item: RatingRecommendationItem) => {
    if (seenIds.has(item.id) || seenKeys.has(item.recommendationKey)) return;
    seenIds.add(item.id);
    seenKeys.add(item.recommendationKey);
    items.push(item);
  };

  // 1. Critical safety issues from hygiene questionnaire first
  if (params.criticalHygieneQuestionIds.length > 0) {
    for (const recId of params.hygieneRecommendationIds) {
      push({
        id: recId,
        category: 'hygiene',
        priority: 'critical',
        recommendationKey: 'hygiene_critical_review',
      });
      if (items.length >= 2) break;
    }
    if (items.length === 0) {
      push({
        id: 'REC_HYGIENE_CRITICAL',
        category: 'hygiene',
        priority: 'critical',
        recommendationKey: 'hygiene_critical_review',
      });
    }
  }

  // 2. Lost points in premises evidence
  if (params.evidence.score < params.evidence.maxScore) {
    push({
      id: 'REC_COMPLETE_PREMISES_PHOTOS',
      category: 'evidence',
      priority: 'high',
      recommendationKey: 'complete_premises_photos',
    });
  }

  // 3. Lost points in examination knowledge
  if (params.examination.score < params.examination.maxScore * 0.8) {
    push({
      id: 'REC_REVIEW_EXAM_TOPICS',
      category: 'examination',
      priority: 'high',
      recommendationKey: 'review_exam_topics',
    });
  }

  // 4. Registration & training opportunities
  if (!params.hasRegistration) {
    push({
      id: 'REC_SUBMIT_REGISTRATION',
      category: 'registration',
      priority: 'medium',
      recommendationKey: 'submit_registration_details',
    });
  }

  if (!params.hasTrainingCertificate) {
    push({
      id: 'REC_COMPLETE_TRAINING',
      category: 'registration',
      priority: 'medium',
      recommendationKey: 'complete_food_hygiene_training',
    });
  }

  // 5. General hygiene improvement if points were lost without critical flags
  if (params.hygiene.score < params.hygiene.maxScore) {
    push({
      id: 'REC_IMPROVE_HYGIENE_PRACTICES',
      category: 'hygiene',
      priority: 'medium',
      recommendationKey: 'improve_hygiene_practices',
    });
  }

  return items.slice(0, 3);
}
