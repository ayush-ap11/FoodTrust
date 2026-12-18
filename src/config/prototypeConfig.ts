/**
 * Centralized FoodTrust Prototype Configuration (B14.6).
 * Active in both development and standalone demonstration APKs.
 */
export const PROTOTYPE_CONFIG = {
  prototypeMode: true,
  requirePassingScoreForCompletionCertificate: false,
  requireVerifiedDocumentsForCompletionCertificate: false,
  requireCompletedPhotosForCompletionCertificate: false,
  allowPracticeCompletionCertificate: true,
  unlimitedExamRetakes: true,
} as const;
