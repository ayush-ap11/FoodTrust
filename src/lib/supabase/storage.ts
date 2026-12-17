import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from './client';

export const FOODTRUST_STORAGE_MAX_BYTES = 10_000_000;

export type StorageBucketId =
  | 'registration-documents'
  | 'training-certificates'
  | 'premises-evidence'
  | 'digital-certificates';

export type ClientUploadBucketId = Exclude<StorageBucketId, 'digital-certificates'>;

export type AllowedStorageMime =
  | 'image/jpeg'
  | 'image/png'
  | 'application/pdf';

export type AllowedStorageExtension = 'jpg' | 'png' | 'pdf';

export interface StorageBucketConfig {
  id: StorageBucketId;
  isPublic: false;
  maxBytes: number;
  allowedMimeTypes: readonly AllowedStorageMime[];
  clientUploadAllowed: boolean;
}

export const STORAGE_BUCKETS: Readonly<Record<StorageBucketId, StorageBucketConfig>> = {
  'registration-documents': {
    id: 'registration-documents',
    isPublic: false,
    maxBytes: FOODTRUST_STORAGE_MAX_BYTES,
    allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
    clientUploadAllowed: true,
  },
  'training-certificates': {
    id: 'training-certificates',
    isPublic: false,
    maxBytes: FOODTRUST_STORAGE_MAX_BYTES,
    allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
    clientUploadAllowed: true,
  },
  'premises-evidence': {
    id: 'premises-evidence',
    isPublic: false,
    maxBytes: FOODTRUST_STORAGE_MAX_BYTES,
    allowedMimeTypes: ['image/jpeg'],
    clientUploadAllowed: true,
  },
  'digital-certificates': {
    id: 'digital-certificates',
    isPublic: false,
    maxBytes: FOODTRUST_STORAGE_MAX_BYTES,
    allowedMimeTypes: ['application/pdf'],
    clientUploadAllowed: false,
  },
} as const;

const CANONICAL_LOWERCASE_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isCanonicalLowercaseUuid(value: unknown): value is string {
  return typeof value === 'string' && CANONICAL_LOWERCASE_UUID_RE.test(value);
}

const MIME_TO_EXTENSION: Readonly<Record<AllowedStorageMime, AllowedStorageExtension>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'application/pdf': 'pdf',
};

export function getExtensionForAllowedMime(
  bucketId: StorageBucketId,
  mimeType: string
): AllowedStorageExtension | null {
  const bucket = STORAGE_BUCKETS[bucketId];
  if (!bucket) return null;
  const normalized = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : '';
  if (!bucket.allowedMimeTypes.includes(normalized as AllowedStorageMime)) {
    return null;
  }
  return MIME_TO_EXTENSION[normalized as AllowedStorageMime] ?? null;
}

export type StorageValidationErrorCode =
  | 'reserved_bucket'
  | 'invalid_bucket'
  | 'invalid_session_uid'
  | 'invalid_business_id'
  | 'invalid_assessment_id'
  | 'invalid_file_uuid'
  | 'invalid_size_bytes'
  | 'unsupported_mime_type';

export interface StorageFileValidationResult {
  valid: boolean;
  errorCode?: StorageValidationErrorCode;
  extension?: AllowedStorageExtension;
  normalizedMime?: AllowedStorageMime;
}

export function validateStorageUploadParams(params: {
  bucket: StorageBucketId;
  mimeType: string;
  sizeBytes: number;
}): StorageFileValidationResult {
  const config = STORAGE_BUCKETS[params.bucket];
  if (!config) {
    return { valid: false, errorCode: 'invalid_bucket' };
  }
  if (!config.clientUploadAllowed) {
    return { valid: false, errorCode: 'reserved_bucket' };
  }
  if (
    typeof params.sizeBytes !== 'number' ||
    !Number.isInteger(params.sizeBytes) ||
    params.sizeBytes < 1 ||
    params.sizeBytes > config.maxBytes
  ) {
    return { valid: false, errorCode: 'invalid_size_bytes' };
  }
  const ext = getExtensionForAllowedMime(params.bucket, params.mimeType);
  if (!ext) {
    return { valid: false, errorCode: 'unsupported_mime_type' };
  }
  return {
    valid: true,
    extension: ext,
    normalizedMime: params.mimeType.trim().toLowerCase() as AllowedStorageMime,
  };
}

export interface StorageKeyResult {
  ok: boolean;
  bucket?: ClientUploadBucketId;
  objectPath?: string;
  extension?: AllowedStorageExtension;
  normalizedMime?: AllowedStorageMime;
  errorCode?: StorageValidationErrorCode;
}

/**
 * Pure object key builder for registration-documents and training-certificates:
 * `<sessionUid>/<cloudBusinessId>/<fileUuid>.<ext>`
 */
export function buildDocumentObjectKey(params: {
  bucket: 'registration-documents' | 'training-certificates' | 'digital-certificates';
  sessionUid: string;
  cloudBusinessId: string;
  fileUuid: string;
  mimeType: string;
  sizeBytes: number;
}): StorageKeyResult {
  if (params.bucket === 'digital-certificates') {
    return { ok: false, errorCode: 'reserved_bucket' };
  }
  if (
    params.bucket !== 'registration-documents' &&
    params.bucket !== 'training-certificates'
  ) {
    return { ok: false, errorCode: 'invalid_bucket' };
  }
  if (!isCanonicalLowercaseUuid(params.sessionUid)) {
    return { ok: false, errorCode: 'invalid_session_uid' };
  }
  if (!isCanonicalLowercaseUuid(params.cloudBusinessId)) {
    return { ok: false, errorCode: 'invalid_business_id' };
  }
  if (!isCanonicalLowercaseUuid(params.fileUuid)) {
    return { ok: false, errorCode: 'invalid_file_uuid' };
  }

  const fileCheck = validateStorageUploadParams({
    bucket: params.bucket,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
  });
  if (!fileCheck.valid || !fileCheck.extension) {
    return { ok: false, errorCode: fileCheck.errorCode };
  }

  return {
    ok: true,
    bucket: params.bucket,
    objectPath: `${params.sessionUid}/${params.cloudBusinessId}/${params.fileUuid}.${fileCheck.extension}`,
    extension: fileCheck.extension,
    normalizedMime: fileCheck.normalizedMime,
  };
}

/**
 * Pure object key builder for premises-evidence:
 * `<sessionUid>/<cloudBusinessId>/<cloudAssessmentId>/<fileUuid>.jpg`
 */
export function buildPremisesEvidenceObjectKey(params: {
  sessionUid: string;
  cloudBusinessId: string;
  cloudAssessmentId: string;
  fileUuid: string;
  mimeType: string;
  sizeBytes: number;
}): StorageKeyResult {
  if (!isCanonicalLowercaseUuid(params.sessionUid)) {
    return { ok: false, errorCode: 'invalid_session_uid' };
  }
  if (!isCanonicalLowercaseUuid(params.cloudBusinessId)) {
    return { ok: false, errorCode: 'invalid_business_id' };
  }
  if (!isCanonicalLowercaseUuid(params.cloudAssessmentId)) {
    return { ok: false, errorCode: 'invalid_assessment_id' };
  }
  if (!isCanonicalLowercaseUuid(params.fileUuid)) {
    return { ok: false, errorCode: 'invalid_file_uuid' };
  }

  const fileCheck = validateStorageUploadParams({
    bucket: 'premises-evidence',
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
  });
  if (!fileCheck.valid || !fileCheck.extension) {
    return { ok: false, errorCode: fileCheck.errorCode };
  }

  return {
    ok: true,
    bucket: 'premises-evidence',
    objectPath: `${params.sessionUid}/${params.cloudBusinessId}/${params.cloudAssessmentId}/${params.fileUuid}.jpg`,
    extension: fileCheck.extension,
    normalizedMime: fileCheck.normalizedMime,
  };
}

/**
 * Resolves the canonical lowercase Supabase auth user UUID from the active session.
 * Never derives identity from demo phone, OTP, or local profile ID.
 */
export async function getActiveSupabaseSessionUid(
  client?: SupabaseClient | null
): Promise<string | null> {
  const target = client !== undefined ? client : getSupabaseClient();
  if (!target) return null;
  try {
    const { data, error } = await target.auth.getSession();
    if (error || !data.session?.user?.id) return null;
    const uid = data.session.user.id;
    return isCanonicalLowercaseUuid(uid) ? uid : null;
  } catch {
    return null;
  }
}
