import type { DashboardProgressResult } from './dashboardProgressService';

export type NextActionId =
  | 'complete_profile'
  | 'complete_registration'
  | 'start_or_resume_photos'
  | 'start_or_resume_questionnaire'
  | 'review_recommendations'
  | 'view_summary';

export interface NextActionDecision {
  id: NextActionId;
  route: string;
}

export function determineNextAction(params: {
  progress: DashboardProgressResult;
  cameraDeniedPermanently?: boolean;
  hasRecommendations?: boolean;
}): NextActionDecision {
  const { progress, cameraDeniedPermanently = false, hasRecommendations = false } = params;

  if (!progress.isProfileComplete) {
    return {
      id: 'complete_profile',
      route: '/(onboarding)/owner-profile',
    };
  }

  if (!progress.isRegistrationDeclared) {
    return {
      id: 'complete_registration',
      route: '/(registration)/registration-status',
    };
  }

  if (
    !cameraDeniedPermanently &&
    progress.evidenceTotal > 0 &&
    progress.evidenceCompleted < progress.evidenceTotal
  ) {
    return {
      id: 'start_or_resume_photos',
      route:
        progress.evidenceCompleted > 0
          ? '/(premises)/photo-checklist'
          : '/(premises)/premises-introduction',
    };
  }

  if (
    progress.questionnaireTotal === 0 ||
    progress.questionnaireAnswered < progress.questionnaireTotal
  ) {
    return {
      id: 'start_or_resume_questionnaire',
      route: '/(assessment)/questionnaire',
    };
  }

  if (hasRecommendations) {
    return {
      id: 'review_recommendations',
      route: '/(assessment)/recommendations',
    };
  }

  return {
    id: 'view_summary',
    route: '/(assessment)/completion',
  };
}
