import {
  ALLOWED_DOCUMENT_EXTENSIONS,
  ALLOWED_DOCUMENT_MIMES,
  MAX_DOCUMENT_SIZE_BYTES,
  REGULATORY_RULES,
  isFssaiRegistrationType,
} from '../constants/regulatory';
import type {
  FssaiDetailsData,
  RegistrationRecord,
  StreetVendorDetailsData,
  VerificationStatus,
} from '../types/registration';

/**
 * Normalizes Devanagari (०-९) numerals into ASCII 0-9 digits.
 */
export function normalizeIndianNumerals(raw: string): string {
  return raw.replace(/[०-९]/g, (ch) => String(ch.charCodeAt(0) - 0x0966));
}

/**
 * Normalizes an FSSAI number by converting Indian numerals and stripping spaces/separators.
 */
export function normalizeFssaiNumber(raw: string): string {
  return normalizeIndianNumerals(raw).replace(/\D/g, '').slice(0, REGULATORY_RULES.fssaiDigitsLength);
}

/**
 * Formats a 14-digit FSSAI number into readable groups: "1234 5678 9012 34".
 */
export function formatFssaiGrouped(raw: string): string {
  const digits = normalizeFssaiNumber(raw);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

/**
 * Checks strictly whether the normalized FSSAI number has exactly 14 numeric digits.
 * Does NOT imply authoritative verification.
 */
export function isValidFssaiNumber(raw: string): boolean {
  const digits = normalizeFssaiNumber(raw);
  return /^[0-9]{14}$/.test(digits);
}

/**
 * Masks sensitive identifiers in summary views (e.g. "••••••••••1234").
 */
export function maskIdentifier(raw: string, visibleTail = 4): string {
  const clean = raw.trim();
  if (!clean) return '';
  if (clean.length <= visibleTail) return '•'.repeat(clean.length);
  const maskedLen = Math.max(4, clean.length - visibleTail);
  return `${'•'.repeat(maskedLen)}${clean.slice(-visibleTail)}`;
}

/**
 * Validates FSSAI details screen fields.
 */
export function validateFssaiDetails(data: FssaiDetailsData): {
  fssaiNumber?: boolean;
  registeredBusinessName?: boolean;
  registeredPremisesAddress?: boolean;
} {
  const errors: {
    fssaiNumber?: boolean;
    registeredBusinessName?: boolean;
    registeredPremisesAddress?: boolean;
  } = {};

  if (!isValidFssaiNumber(data.fssaiNumber)) {
    errors.fssaiNumber = true;
  }
  if (data.registeredBusinessName.trim().length < 2) {
    errors.registeredBusinessName = true;
  }
  if (data.registeredPremisesAddress.trim().length < 4) {
    errors.registeredPremisesAddress = true;
  }
  return errors;
}

/**
 * Validates Street Vendor Registration details.
 */
export function validateStreetVendorDetails(data: StreetVendorDetailsData): {
  issuingAuthority?: boolean;
  issuingState?: boolean;
} {
  const errors: { issuingAuthority?: boolean; issuingState?: boolean } = {};
  if (data.issuingAuthority.trim().length < 2 && data.localAuthorityName.trim().length < 2) {
    errors.issuingAuthority = true;
  }
  if (data.issuingState.trim().length < 2) {
    errors.issuingState = true;
  }
  return errors;
}

export type DocumentValidationErrorCode =
  | 'unsupported_type'
  | 'empty_file'
  | 'too_large'
  | 'corrupted_file';

export interface DocumentValidationResult {
  valid: boolean;
  errorCode?: DocumentValidationErrorCode;
  normalizedMime?: string;
}

export function getExtensionFromName(name: string): string {
  const parts = name.trim().toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function inferMimeFromExtension(ext: string): string | null {
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'pdf':
      return 'application/pdf';
    default:
      return null;
  }
}

/**
 * Inspects file magic bytes to ensure the file content matches an allowed type.
 * - JPEG: FF D8 FF
 * - PNG: 89 50 4E 47
 * - PDF: 25 50 44 46 2D ("%PDF-")
 */
export function isValidDocumentMagicBytes(
  bytes: Uint8Array,
  expectedMime: string
): boolean {
  if (bytes.length < 4) return false;
  if (expectedMime === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (expectedMime === 'image/png') {
    const hasPrefix =
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47;
    if (!hasPrefix) return false;
    if (bytes.length >= 8) {
      return (
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    }
    return true;
  }
  if (expectedMime === 'application/pdf') {
    const hasPrefix =
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46;
    if (!hasPrefix) return false;
    if (bytes.length >= 5) {
      return bytes[4] === 0x2d; // '-' in %PDF-
    }
    return true;
  }
  return false;
}

export function detectImageMimeFromMagicBytes(
  bytes: Uint8Array
): 'image/jpeg' | 'image/png' | null {
  if (isValidDocumentMagicBytes(bytes, 'image/jpeg')) return 'image/jpeg';
  if (isValidDocumentMagicBytes(bytes, 'image/png')) return 'image/png';
  return null;
}

export function detectDocumentMimeFromMagicBytes(
  bytes: Uint8Array
): 'image/jpeg' | 'image/png' | 'application/pdf' | null {
  if (isValidDocumentMagicBytes(bytes, 'application/pdf')) return 'application/pdf';
  return detectImageMimeFromMagicBytes(bytes);
}

const EFFECTIVE_MAX_DOCUMENT_BYTES = Math.min(MAX_DOCUMENT_SIZE_BYTES, 10_000_000);

export function validateDocumentCandidate(params: {
  name: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  headerBytes?: Uint8Array | null;
}): DocumentValidationResult {
  const ext = getExtensionFromName(params.name);
  const inferredMime = inferMimeFromExtension(ext);
  const rawMime = params.mimeType?.toLowerCase().trim() || '';
  const isGenericMime =
    rawMime === '' || rawMime === 'application/octet-stream';

  let resolvedMime: string | null = (
    ALLOWED_DOCUMENT_MIMES as readonly string[]
  ).includes(rawMime)
    ? rawMime
    : inferredMime;

  const hasAllowedExt =
    ext === '' || (ALLOWED_DOCUMENT_EXTENSIONS as readonly string[]).includes(ext);

  if (
    !resolvedMime &&
    hasAllowedExt &&
    isGenericMime &&
    params.headerBytes &&
    params.headerBytes.length >= 4
  ) {
    resolvedMime = detectDocumentMimeFromMagicBytes(params.headerBytes);
  }

  if (!resolvedMime || !hasAllowedExt) {
    return { valid: false, errorCode: 'unsupported_type' };
  }

  if (typeof params.sizeBytes !== 'number' || params.sizeBytes <= 0) {
    return { valid: false, errorCode: 'empty_file' };
  }

  if (params.sizeBytes > EFFECTIVE_MAX_DOCUMENT_BYTES) {
    return { valid: false, errorCode: 'too_large' };
  }

  if (params.headerBytes && params.headerBytes.length >= 4) {
    if (!isValidDocumentMagicBytes(params.headerBytes, resolvedMime)) {
      // Android ImagePicker/DocumentPicker may return a PNG with a .jpg fallback name or vice versa
      const detectedMime = detectDocumentMimeFromMagicBytes(params.headerBytes);
      if (detectedMime) {
        resolvedMime = detectedMime;
      } else {
        return { valid: false, errorCode: 'corrupted_file' };
      }
    }
  }

  return { valid: true, normalizedMime: resolvedMime };
}

/**
 * Computes the honest local verification status without ever claiming VERIFIED
 * in offline/demo mode.
 */
export function computeRegistrationVerificationStatus(
  record: RegistrationRecord,
  hasUploadedMainDoc: boolean
): VerificationStatus {
  if (
    !record.registrationType ||
    record.registrationType === 'NOT_REGISTERED' ||
    record.registrationType === 'UNKNOWN'
  ) {
    return 'NOT_PROVIDED';
  }

  if (isFssaiRegistrationType(record.registrationType)) {
    const fssaiErrors = validateFssaiDetails(record.fssai);
    if (Object.keys(fssaiErrors).length > 0) return 'DRAFT';
    return hasUploadedMainDoc ? 'SAVED_LOCALLY' : 'DRAFT';
  }

  if (record.registrationType === 'STREET_VENDOR') {
    const svErrors = validateStreetVendorDetails(record.streetVendor);
    if (Object.keys(svErrors).length > 0) return 'DRAFT';
    return hasUploadedMainDoc ? 'SAVED_LOCALLY' : 'DRAFT';
  }

  if (record.registrationType === 'APPLICATION_PENDING') {
    return record.applicationPending.applicationRefNumber.trim() || hasUploadedMainDoc
      ? 'SAVED_LOCALLY'
      : 'DRAFT';
  }

  return 'DRAFT';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
