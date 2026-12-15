import type {
  PhotoCategoryId,
  PhotoEvidence,
  PhotoRequirementDefinition,
  PremisesAssessmentRecord,
} from '../types/premises';
import type { ChecklistProgressSummary } from '../utils/premisesChecklist';

export interface SavePhotoInput {
  profileId: string;
  businessId: string;
  assessmentId: string;
  requirementId: PhotoCategoryId;
  category: PhotoCategoryId;
  tempMainUri: string;
  tempThumbUri: string;
  width: number;
  height: number;
  fileSize: number;
  sha256: string;
  capturedAtUtc: string;
  location: {
    latitude: number | null;
    longitude: number | null;
    accuracyMeters: number | null;
    locationCapturedAtUtc: string | null;
    locationStatus: PhotoEvidence['locationStatus'];
    locationPrecision: PhotoEvidence['locationPrecision'];
    locationAccuracyTier: PhotoEvidence['locationAccuracyTier'];
    isStaleLocation: boolean;
  };
}

export interface PhotoEvidenceRepository {
  savePhoto(input: SavePhotoInput): Promise<PhotoEvidence>;
  getPhoto(photoId: string): Promise<PhotoEvidence | null>;
  getPhotosByAssessment(assessmentId: string): Promise<PhotoEvidence[]>;
  getPhotosByCategory(
    assessmentId: string,
    category: PhotoCategoryId
  ): Promise<PhotoEvidence[]>;
  replacePhoto(existingPhotoId: string, input: SavePhotoInput): Promise<PhotoEvidence>;
  deletePhoto(photoId: string): Promise<void>;
  generateThumbnail(sourceUri: string, width: number, height: number): Promise<string>;
  getCompletionProgress(
    definitions: PhotoRequirementDefinition[],
    assessment: PremisesAssessmentRecord
  ): Promise<ChecklistProgressSummary>;
  checkFileExists(photoId: string): Promise<boolean>;
  deleteAssessmentEvidence(assessmentId: string): Promise<void>;
  deleteAllForProfile(profileId: string): Promise<void>;
}
