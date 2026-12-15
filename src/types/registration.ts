export type RegistrationType =
  | 'FSSAI_REGISTRATION'
  | 'FSSAI_STATE'
  | 'FSSAI_CENTRAL'
  | 'STREET_VENDOR'
  | 'APPLICATION_PENDING'
  | 'NOT_REGISTERED'
  | 'UNKNOWN';

export type VerificationStatus =
  | 'NOT_PROVIDED'
  | 'DRAFT'
  | 'SAVED_LOCALLY'
  | 'PENDING_REVIEW'
  | 'VERIFIED'
  | 'MISMATCH'
  | 'REJECTED'
  | 'REQUIRES_UPDATE';

export type ValidityType = 'perpetual' | 'dated' | 'unknown';

export type OfficialRegistrationStatus =
  | 'active'
  | 'suspended'
  | 'cancelled_or_surrendered'
  | 'unknown';

export type DocumentCategory =
  | 'fssai_certificate'
  | 'street_vendor_certificate'
  | 'application_acknowledgement'
  | 'fostac_certificate';

export interface StoredDocumentMeta {
  id: string;
  profileId: string;
  businessId: string;
  category: DocumentCategory;
  displayName: string;
  fileUri: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
  verificationStatus: VerificationStatus;
}

export interface FssaiDetailsData {
  fssaiNumber: string;
  registeredBusinessName: string;
  registeredPremisesAddress: string;
  licenceCategory: 'FSSAI_REGISTRATION' | 'FSSAI_STATE' | 'FSSAI_CENTRAL' | '';
  issueDate: string;
  validityType: ValidityType;
  validityDate: string;
  officialStatus: OfficialRegistrationStatus;
  documentId: string | null;
}

export interface StreetVendorDetailsData {
  covNumber: string;
  issuingAuthority: string;
  localAuthorityName: string;
  townVendingCommittee: string;
  issuingState: string;
  issueDate: string;
  documentId: string | null;
}

export interface ApplicationPendingData {
  applicationRefNumber: string;
  applicationDate: string;
  applicationCategory: 'FSSAI_REGISTRATION' | 'FSSAI_STATE' | 'FSSAI_CENTRAL' | 'STREET_VENDOR' | '';
  documentId: string | null;
}

export interface FostacTrainingData {
  wantsToAddCertificate: boolean | null;
  holderName: string;
  certificateNumber: string;
  trainingProgramme: string;
  issuingOrganisation: string;
  completionDate: string;
  validityDate: string;
  documentId: string | null;
}

export type RegistrationStepKey =
  | 'registration-status'
  | 'fssai-details'
  | 'street-vendor-details'
  | 'application-details'
  | 'training-certificate'
  | 'document-review'
  | 'registration-summary';

export interface RegistrationRecord {
  schemaVersion: number;
  profileId: string;
  businessId: string;
  registrationType: RegistrationType | '';
  verificationStatus: VerificationStatus;
  fssai: FssaiDetailsData;
  streetVendor: StreetVendorDetailsData;
  applicationPending: ApplicationPendingData;
  fostacTraining: FostacTrainingData;
  accuracyConfirmed: boolean;
  lastStep: RegistrationStepKey;
  updatedAt: string;
  completedAt: string | null;
}
