export type BasePhotoCategoryId =
  | 'SHOP_EXTERIOR'
  | 'PREPARATION_AREA'
  | 'COOKING_UTENSILS'
  | 'COOKING_EQUIPMENT'
  | 'WATER_SOURCE'
  | 'HANDWASHING_AREA'
  | 'FOOD_STORAGE'
  | 'REFRIGERATOR'
  | 'SERVING_COUNTER'
  | 'WASTE_DISPOSAL'
  | 'CLEANING_SUPPLIES'
  | 'REGISTRATION_DISPLAY';

export type ConditionalPhotoCategoryId =
  | 'RAW_MEAT_STORAGE'
  | 'SEPARATE_CHOPPING_BOARDS'
  | 'FRYING_OIL_STORAGE'
  | 'ICE_STORAGE'
  | 'MILK_DAIRY_STORAGE'
  | 'CUT_FRUITS_VEGETABLES'
  | 'CHUTNEY_STORAGE'
  | 'DELIVERY_PACKAGING'
  | 'FOOD_TRANSPORT_CONTAINERS'
  | 'EXTERNAL_PREPARATION_KITCHEN';

export type PhotoCategoryId = BasePhotoCategoryId | ConditionalPhotoCategoryId;

export type RequirementLevel = 'required' | 'conditional';

export type RequirementCompletionStatus =
  | 'not_started'
  | 'captured'
  | 'location_unavailable'
  | 'needs_retake'
  | 'facility_unavailable'
  | 'not_applicable';

export type LocationAccuracyTier = 'good' | 'moderate' | 'low' | 'unknown';

export type LocationStatus =
  | 'captured'
  | 'permission_denied'
  | 'gps_disabled'
  | 'timeout'
  | 'unavailable';

export type LocationPrecision = 'precise' | 'approximate' | 'unknown';

export type EvidenceIntegrityStatus =
  | 'SAVED_LOCALLY'
  | 'NEEDS_REVIEW'
  | 'DUPLICATE_FLAGGED';

export interface PhotoEvidence {
  id: string;
  profileId: string;
  businessId: string;
  assessmentId: string;
  requirementId: PhotoCategoryId;
  category: PhotoCategoryId;
  localFileReference: string;
  thumbnailReference: string;
  captureSource: 'live_camera';
  capturedAtUtc: string;
  locationCapturedAtUtc: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  locationStatus: LocationStatus;
  locationPrecision: LocationPrecision;
  locationAccuracyTier: LocationAccuracyTier;
  isStaleLocation: boolean;
  width: number;
  height: number;
  fileSize: number;
  mimeType: 'image/jpeg';
  sha256: string;
  evidenceStatus: EvidenceIntegrityStatus;
  createdAt: string;
  updatedAt: string;
  schemaVersion: number;
}

export interface RequirementState {
  requirementId: PhotoCategoryId;
  status: RequirementCompletionStatus;
  photoId: string | null;
  reasonText: string;
  updatedAt: string;
}

export type AssessmentOverallStatus =
  | 'IN_PROGRESS'
  | 'SAVED_LOCALLY'
  | 'EVIDENCE_INCOMPLETE'
  | 'READY_FOR_REVIEW';

export type PremisesStepKey =
  | 'premises-introduction'
  | 'permissions'
  | 'photo-checklist'
  | 'premises-summary';

export interface PremisesAssessmentRecord {
  schemaVersion: number;
  assessmentId: string;
  profileId: string;
  businessId: string;
  overallStatus: AssessmentOverallStatus;
  requirements: Record<string, RequirementState>;
  lastStep: PremisesStepKey;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface PhotoRequirementDefinition {
  id: PhotoCategoryId;
  level: RequirementLevel;
  allowFacilityUnavailable: boolean;
  allowNotApplicable: boolean;
}
