import type { RegistrationStepKey, RegistrationType } from '../types/registration';

export const FOSCOS_PORTAL_URL = 'https://foscos.fssai.gov.in/';

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_DOCUMENT_EXTENSIONS = ['jpg', 'jpeg', 'png', 'pdf'] as const;

export const ALLOWED_DOCUMENT_MIMES = [
  'image/jpeg',
  'image/png',
  'application/pdf',
] as const;

export const REGISTRATION_TYPES: RegistrationType[] = [
  'FSSAI_REGISTRATION',
  'FSSAI_STATE',
  'FSSAI_CENTRAL',
  'STREET_VENDOR',
  'APPLICATION_PENDING',
  'NOT_REGISTERED',
  'UNKNOWN',
];

/**
 * 2026 FSSAI Licensing Reform Rules:
 * - Perpetual validity is supported; expiry date is never mandatory.
 * - Older printed expiry dates are not automatically flagged as invalid.
 * - Street Vendors Act certificates may qualify for deemed FSSAI registration
 *   under applicable regulations, but require review rather than auto-approval.
 */
export const REGULATORY_RULES = {
  fssaiDigitsLength: 14,
  requireExpiryDate: false,
  autoInvalidateOlderExpiry: false,
  streetVendorRequiresReview: true,
} as const;

export function isFssaiRegistrationType(type: RegistrationType | ''): boolean {
  return (
    type === 'FSSAI_REGISTRATION' ||
    type === 'FSSAI_STATE' ||
    type === 'FSSAI_CENTRAL'
  );
}

export function getNextStepAfterStatus(
  type: RegistrationType,
  hasFostacYes: boolean
): RegistrationStepKey {
  if (isFssaiRegistrationType(type)) return 'fssai-details';
  if (type === 'STREET_VENDOR') return 'street-vendor-details';
  if (type === 'APPLICATION_PENDING') return 'application-details';
  return hasFostacYes ? 'training-certificate' : 'document-review';
}
