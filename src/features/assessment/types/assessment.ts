import type {
  BusinessCategoryId,
  DietaryCategory,
  FoodTypeId,
  PracticeQuestionKey,
  PrepLocation,
  ServiceType,
} from '../../../types/profile';
import type { PhotoCategoryId } from '../../../types/premises';

export type AssessmentCategoryId =
  | 'utensils_equipment'
  | 'water_ice_safety'
  | 'food_prep_storage'
  | 'personal_hygiene'
  | 'oil_ingredients'
  | 'cleaning_waste'
  | 'pest_control'
  | 'customer_allergies'
  | 'business_specific';

export type QuestionType =
  | 'single_choice'
  | 'multi_choice'
  | 'binary'
  | 'segmented'
  | 'frequency'
  | 'material_grid'
  | 'dropdown';

export type RegulatorySource =
  | 'FSSAI_SCHEDULE_4'
  | 'FSSAI_HYGIENE_RATING'
  | 'FOSTAC'
  | 'FSSAI_CATERING_CHECKLIST';

export type ContentReviewStatus = 'reviewed' | 'needs_content_review';

export type RiskLevel = 'low' | 'medium' | 'high';

export interface ApplicabilityRule {
  always?: boolean;
  businessCategories?: BusinessCategoryId[];
  dietaryAny?: DietaryCategory[];
  foodTypesAny?: FoodTypeId[];
  practicesTrue?: PracticeQuestionKey[];
  serviceTypesAny?: ServiceType[];
  prepLocationsAny?: PrepLocation[];
  followUpOn?: {
    questionId: string;
    anyOptionIds: string[];
  };
}

export interface QuestionDefinition {
  id: string;
  categoryId: AssessmentCategoryId;
  type: QuestionType;
  optionIds: string[];
  required: boolean;
  allowOtherText?: boolean;
  applicability: ApplicabilityRule;
  relatedPhotoCategories: PhotoCategoryId[];
  riskLevel: RiskLevel;
  recommendationId?: string;
  regulatorySource: RegulatorySource;
  contentVersion: number;
  reviewStatus: ContentReviewStatus;
}

export interface QuestionAnswer {
  questionId: string;
  selectedOptionIds: string[];
  otherText?: string;
  updatedAt: string;
}

export type AssessmentStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'NEEDS_REVIEW';

export interface AssessmentSession {
  schemaVersion: number;
  assessmentId: string;
  profileId: string;
  businessId: string;
  questionnaireVersion: number;
  applicableQuestionIds: string[];
  answers: Record<string, QuestionAnswer>;
  currentIndex: number;
  completedCategories: AssessmentCategoryId[];
  linkedEvidenceIds: string[];
  startedAt: string;
  updatedAt: string;
  completedAt: string | null;
  status: AssessmentStatus;
}

export type RecommendationGroup =
  | 'needs_attention'
  | 'recommended_improvement'
  | 'further_info_required';

export interface ImprovementRecommendation {
  id: string;
  group: RecommendationGroup;
  questionId: string;
  relatedPhotoCategories: PhotoCategoryId[];
  linkedPhotoId: string | null;
  regulatorySource: RegulatorySource;
}
