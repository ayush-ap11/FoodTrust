import type { LanguageCode } from '../../types/profile';
import type { RegistrationType, VerificationStatus } from '../../types/registration';
import type {
  RatingEligibilityStatus,
  RatingVersion,
  StarRatingValue,
} from '../rating/ratingTypes';

export type CertificateStatus =
  | 'DEMO'
  | 'PENDING'
  | 'ISSUED'
  | 'EXPIRED'
  | 'SUPERSEDED'
  | 'REVOKED'
  | 'GENERATION_FAILED';

export type CertificateSignatureStatus =
  | 'UNSIGNED_PROTOTYPE'
  | 'DEMO_MARK_ONLY'
  | 'DIGEST_RECORDED'
  | 'CRYPTOGRAPHICALLY_SIGNED';

export type CertificateRegistrationDisplayStatus =
  | 'fssai_verified'
  | 'fssai_submitted'
  | 'street_vendor_verified'
  | 'street_vendor_submitted'
  | 'verification_pending'
  | 'not_provided'
  | 'expired';

export interface CertificateSnapshot {
  id: string;
  ownerId: string;
  businessId: string;
  ratingSnapshotId: string;
  certificateNumber: string;
  templateVersion: string;
  ratingVersion: RatingVersion;
  sourceRevision: string;
  starRating: StarRatingValue;
  overallScore: number;
  businessNameSnapshot: string;
  ownerNameSnapshot: string;
  locationSnapshot: string;
  registrationTypeSnapshot: RegistrationType | '';
  registrationStatusSnapshot: CertificateRegistrationDisplayStatus;
  issuedAt: string;
  expiresAt: string;
  status: CertificateStatus;
  storagePath: string | null;
  localPdfUri: string | null;
  pdfSha256: string | null;
  signatureStatus: CertificateSignatureStatus;
  isDemo: boolean;
  language: LanguageCode;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateEligibilityResult {
  eligible: boolean;
  isDemoAllowed: boolean;
  reasonCode:
    | 'ELIGIBLE'
    | 'DEMO_PROVISIONAL_ONLY'
    | 'RATING_MISSING'
    | 'RATING_INCOMPLETE'
    | 'RATING_UNDER_REVIEW'
    | 'RATING_NOT_QUALIFIED'
    | 'RATING_SUPERSEDED'
    | 'RATING_REVOKED'
    | 'PRACTICE_EXAM_ONLY'
    | 'STAR_RATING_ZERO'
    | 'PROVISIONAL_OFFLINE';
}

export interface CertificatePdfValidationResult {
  valid: boolean;
  fileUri: string | null;
  sizeBytes: number;
  numberOfPages: number;
  sha256: string | null;
  errorCode?:
    | 'FILE_MISSING'
    | 'EMPTY_FILE'
    | 'INVALID_PDF_HEADER'
    | 'INVALID_PAGE_COUNT'
    | 'GENERATION_FAILED';
}

export interface CertificateDemoFixtureSpec {
  id: string;
  label: string;
  starRating: StarRatingValue;
  overallScore: number;
  status: CertificateStatus;
  ratingEligibility: RatingEligibilityStatus;
  registrationVerification: VerificationStatus;
}
