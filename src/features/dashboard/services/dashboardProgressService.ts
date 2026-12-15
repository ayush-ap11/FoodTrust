import type { FoodTrustProfile } from '../../../types/profile';
import type {
  PhotoEvidence,
  PhotoRequirementDefinition,
  PremisesAssessmentRecord,
} from '../../../types/premises';
import type { RegistrationRecord } from '../../../types/registration';
import { getChecklistProgress } from '../../../utils/premisesChecklist';
import {
  validateBusinessAddress,
  validateBusinessCategories,
  validateBusinessProfile,
  validateFoodDetails,
  validateOwnerProfile,
} from '../../../utils/validation';
import { computeAssessmentProgress } from '../../assessment/services/assessmentProgressService';
import type { AssessmentSession } from '../../assessment/types/assessment';

export const WORKFLOW_WEIGHTS = {
  profile: 20,
  registration: 15,
  evidence: 30,
  questionnaire: 35,
} as const;

export interface DashboardProgressResult {
  overallPercent: number;
  profileRatio: number;
  registrationRatio: number;
  evidenceRatio: number;
  questionnaireRatio: number;
  isProfileComplete: boolean;
  isRegistrationDeclared: boolean;
  evidenceCompleted: number;
  evidenceTotal: number;
  evidenceCaptured: number;
  questionnaireAnswered: number;
  questionnaireTotal: number;
}

export function computeProfileCompletionRatio(
  profile: FoodTrustProfile | null | undefined
): number {
  if (!profile) return 0;
  let sectionsDone = 0;
  if (Object.keys(validateOwnerProfile(profile.owner)).length === 0) sectionsDone++;
  if (Object.keys(validateBusinessProfile(profile.business)).length === 0) sectionsDone++;
  if (Object.keys(validateBusinessCategories(profile.categories)).length === 0) sectionsDone++;
  if (Object.keys(validateFoodDetails(profile.foodDetails, profile.categories)).length === 0) {
    sectionsDone++;
  }
  if (Object.keys(validateBusinessAddress(profile.address)).length === 0) sectionsDone++;
  return sectionsDone / 5;
}

export function computeRegistrationCompletionRatio(
  registration: RegistrationRecord | null | undefined
): number {
  if (!registration || !registration.registrationType) return 0;
  if (registration.completedAt) return 1;
  // Explicitly declaring Not Registered or Unknown still completes the declaration step once confirmed/saved
  return 0.5;
}

export function computeDashboardProgress(params: {
  profile: FoodTrustProfile | null | undefined;
  registration: RegistrationRecord | null | undefined;
  premisesRequirements: PhotoRequirementDefinition[];
  premisesAssessment: PremisesAssessmentRecord | null | undefined;
  premisesPhotos: PhotoEvidence[];
  assessmentSession: AssessmentSession | null | undefined;
}): DashboardProgressResult {
  const {
    profile,
    registration,
    premisesRequirements,
    premisesAssessment,
    premisesPhotos,
    assessmentSession,
  } = params;

  const profileRatio = computeProfileCompletionRatio(profile);
  const registrationRatio = computeRegistrationCompletionRatio(registration);

  const evidenceProgress = getChecklistProgress(
    premisesRequirements,
    premisesAssessment?.requirements ?? {},
    premisesPhotos
  );
  const evidenceRatio =
    evidenceProgress.total > 0
      ? Math.min(1, evidenceProgress.completed / evidenceProgress.total)
      : 0;

  const qIds = assessmentSession?.applicableQuestionIds ?? [];
  const qProgress = computeAssessmentProgress(
    qIds,
    assessmentSession?.answers ?? {}
  );
  const questionnaireRatio = qProgress.ratio;

  const rawPercent =
    profileRatio * WORKFLOW_WEIGHTS.profile +
    registrationRatio * WORKFLOW_WEIGHTS.registration +
    evidenceRatio * WORKFLOW_WEIGHTS.evidence +
    questionnaireRatio * WORKFLOW_WEIGHTS.questionnaire;

  return {
    overallPercent: Math.round(Math.min(100, Math.max(0, rawPercent))),
    profileRatio,
    registrationRatio,
    evidenceRatio,
    questionnaireRatio,
    isProfileComplete: profileRatio === 1,
    isRegistrationDeclared: registrationRatio === 1,
    evidenceCompleted: evidenceProgress.completed,
    evidenceTotal: evidenceProgress.total,
    evidenceCaptured: evidenceProgress.capturedCount,
    questionnaireAnswered: qProgress.answeredCount,
    questionnaireTotal: qProgress.totalApplicable,
  };
}
