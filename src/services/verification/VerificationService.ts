import type { RegistrationRecord, VerificationStatus } from '../../types/registration';

export interface VerificationSubmissionResult {
  status: VerificationStatus;
  submittedAt: string;
}

/**
 * Future backend VerificationService contract.
 * Module 03 intentionally does NOT provide a mock service returning VERIFIED.
 */
export interface VerificationService {
  submitForReview(record: RegistrationRecord): Promise<VerificationSubmissionResult>;
  invalidateIfModified(
    previous: RegistrationRecord,
    next: RegistrationRecord
  ): VerificationStatus;
}

export function invalidateVerificationOnEdit(
  previousStatus: VerificationStatus
): VerificationStatus {
  if (previousStatus === 'VERIFIED' || previousStatus === 'PENDING_REVIEW') {
    return 'REQUIRES_UPDATE';
  }
  return previousStatus;
}
