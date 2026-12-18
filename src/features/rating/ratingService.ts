import type { ExamEvaluationResult } from '../../types/exam';
import type {
  PhotoEvidence,
  PhotoRequirementDefinition,
  RequirementState,
} from '../../types/premises';
import type { RegistrationRecord, StoredDocumentMeta } from '../../types/registration';
import type {
  QuestionAnswer,
  QuestionDefinition,
} from '../assessment/types/assessment';
import { calculateFoodTrustRating } from './ratingEngine';
import {
  calculateRatingSupabase,
  loadLatestRatingSnapshot,
  saveRatingSnapshotLocal,
} from './ratingRepository';
import type { FoodTrustRatingSnapshot } from './ratingTypes';

export interface ComputeAndSaveRatingParams {
  ownerId: string;
  businessId: string;
  cloudBusinessId?: string | null;
  cloudAssessmentId?: string | null;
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
  allowPracticeExam?: boolean;
  isDemoFixture?: boolean;
}

/**
 * Computes and persists the Food Knowledge & Trust Rating.
 * Uses authoritative server RPC when cloud IDs & connectivity are available,
 * and falls back cleanly to deterministic offline provisional calculation.
 */
export async function computeAndPersistFoodTrustRating(
  params: ComputeAndSaveRatingParams
): Promise<FoodTrustRatingSnapshot> {
  if (params.cloudBusinessId && !params.isDemoFixture) {
    try {
      const serverSnapshot = await calculateRatingSupabase({
        businessId: params.cloudBusinessId,
        assessmentId: params.cloudAssessmentId ?? null,
        examSessionId: params.examResult?.examSessionId ?? null,
      });
      if (serverSnapshot) {
        await saveRatingSnapshotLocal({
          ...serverSnapshot,
          ownerId: params.ownerId,
          businessId: params.businessId,
        });
        return serverSnapshot;
      }
    } catch {
      // Offline or un-deployed backend -> fall back to offline provisional rating
    }
  }

  const localProvisional = calculateFoodTrustRating({
    ownerId: params.ownerId,
    businessId: params.businessId,
    assessmentId: params.assessmentId,
    examResult: params.examResult,
    applicableQuestions: params.applicableQuestions,
    answers: params.answers,
    premisesRequirements: params.premisesRequirements,
    requirementStates: params.requirementStates,
    photos: params.photos,
    registration: params.registration,
    documents: params.documents,
    hygieneUpdatedAt: params.hygieneUpdatedAt,
    premisesUpdatedAt: params.premisesUpdatedAt,
    isOfflineProvisional: !params.isDemoFixture,
    allowPracticeExam: params.allowPracticeExam,
    isDemoFixture: params.isDemoFixture,
  });

  await saveRatingSnapshotLocal(localProvisional);
  return localProvisional;
}

export async function getOrComputeLatestRating(
  params: ComputeAndSaveRatingParams
): Promise<FoodTrustRatingSnapshot> {
  const existing = await loadLatestRatingSnapshot(params.ownerId, params.businessId);
  const fresh = calculateFoodTrustRating({
    ownerId: params.ownerId,
    businessId: params.businessId,
    assessmentId: params.assessmentId,
    examResult: params.examResult,
    applicableQuestions: params.applicableQuestions,
    answers: params.answers,
    premisesRequirements: params.premisesRequirements,
    requirementStates: params.requirementStates,
    photos: params.photos,
    registration: params.registration,
    documents: params.documents,
    hygieneUpdatedAt: params.hygieneUpdatedAt,
    premisesUpdatedAt: params.premisesUpdatedAt,
    isOfflineProvisional: !params.isDemoFixture,
    allowPracticeExam: params.allowPracticeExam,
    isDemoFixture: params.isDemoFixture,
  });

  if (
    existing &&
    existing.sourceRevision === fresh.sourceRevision &&
    existing.starRating === fresh.starRating &&
    !existing.isStale
  ) {
    return existing;
  }

  return computeAndPersistFoodTrustRating(params);
}
