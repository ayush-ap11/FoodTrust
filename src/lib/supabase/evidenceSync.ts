import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import { isDevEvidenceSyncEnabled } from '../../config/environment';
import { EVIDENCE_SYNC_STATE_KEY } from '../../storage/keys';
import type {
  PhotoCategoryId,
  PhotoEvidence,
  RequirementCompletionStatus,
} from '../../types/premises';
import {
  type BusinessLocationContext,
  evaluateBusinessLocationContext,
  isValidGpsCoordinatePair,
} from '../../utils/locationHelpers';
import { isValidDocumentMagicBytes } from '../../utils/registrationValidation';
import {
  getCachedCloudAssessmentId,
  resolveOrCreateCloudAssessment,
} from './assessmentCloudRepository';
import { getSupabaseClient } from './client';
import {
  computeProfileSyncBackoffMs,
  getCloudProfileIds,
  type ProfileSyncStorageAdapter,
} from './profileSyncQueue';
import { classifySyncError } from './profileSyncRepository';
import {
  buildPremisesEvidenceObjectKey,
  FOODTRUST_STORAGE_MAX_BYTES,
  isCanonicalLowercaseUuid,
} from './storage';

export type EvidenceUploadStatus =
  | 'pending'
  | 'waiting_for_profile'
  | 'waiting_for_assessment'
  | 'uploading'
  | 'metadata_pending'
  | 'synced'
  | 'failed';

export type DbEvidenceResponse =
  | 'captured'
  | 'unavailable'
  | 'not_applicable'
  | 'pending';

export const MAX_EVIDENCE_SYNC_ATTEMPTS = 5;

export interface EvidenceSyncJob {
  ownerId: string;
  localProfileId: string;
  localAssessmentId: string;
  localEvidenceId: string;
  requirementId: PhotoCategoryId;
  response: DbEvidenceResponse;
  requirementStatus: RequirementCompletionStatus;
  reason: string | null;
  fileUuid: string | null;
  objectPath: string | null;
  photoSnapshot: PhotoEvidence | null;
  locationContext: BusinessLocationContext | null;
  status: EvidenceUploadStatus;
  attempts: number;
  nextRetryAt: number | null;
  lastErrorCode: string | null;
  cloudEvidenceId: string | null;
  updatedAt: string;
}

export interface OwnerEvidenceSyncState {
  latestByRequirement: Record<string, string>;
  jobs: Record<string, EvidenceSyncJob>;
}

export type AllEvidenceSyncState = Record<string, OwnerEvidenceSyncState>;

export interface EvidenceSyncDependencies {
  client?: SupabaseClient | null;
  isEnabled?: () => boolean;
  storage?: ProfileSyncStorageAdapter;
  profileSyncStorage?: ProfileSyncStorageAdapter;
  assessmentStorage?: ProfileSyncStorageAdapter;
  now?: () => number;
  generateUuid?: () => string;
  readFileArrayBuffer?: (fileUri: string) => Promise<ArrayBuffer>;
  computeSha256Hex?: (buffer: ArrayBuffer) => Promise<string>;
}

export interface EvidenceSyncProcessResult {
  synced: number;
  failed: number;
  skippedReason?: 'disabled' | 'unconfigured' | 'no_session';
}

const defaultStorage: ProfileSyncStorageAdapter = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
};

function logDevSanitized(message: string): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log(message);
  }
}

async function readAllEvidenceState(
  storage: ProfileSyncStorageAdapter
): Promise<AllEvidenceSyncState> {
  try {
    const raw = await storage.getItem(EVIDENCE_SYNC_STATE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AllEvidenceSyncState) : {};
  } catch {
    return {};
  }
}

async function writeAllEvidenceState(
  storage: ProfileSyncStorageAdapter,
  state: AllEvidenceSyncState
): Promise<void> {
  await storage.setItem(EVIDENCE_SYNC_STATE_KEY, JSON.stringify(state));
}

function ensureOwnerEvidenceBucket(
  all: AllEvidenceSyncState,
  ownerId: string
): OwnerEvidenceSyncState {
  if (!all[ownerId]) {
    all[ownerId] = { latestByRequirement: {}, jobs: {} };
  }
  return all[ownerId];
}

async function defaultReadFileArrayBuffer(fileUri: string): Promise<ArrayBuffer> {
  const file = new File(fileUri);
  if (!file.exists) {
    throw new Error('missing_file');
  }
  return file.arrayBuffer();
}

async function defaultComputeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function mapRequirementStatusToDbResponse(
  status: RequirementCompletionStatus
): DbEvidenceResponse {
  switch (status) {
    case 'captured':
    case 'location_unavailable':
    case 'needs_retake':
      return 'captured';
    case 'facility_unavailable':
      return 'unavailable';
    case 'not_applicable':
      return 'not_applicable';
    default:
      return 'pending';
  }
}

export function normalizeEvidenceCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
  accuracyMeters: number | null | undefined
): {
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
} {
  if (!isValidGpsCoordinatePair(latitude, longitude)) {
    return { latitude: null, longitude: null, accuracyMeters: null };
  }
  const safeAccuracy =
    typeof accuracyMeters === 'number' &&
    Number.isFinite(accuracyMeters) &&
    accuracyMeters >= 0
      ? accuracyMeters
      : null;
  return {
    latitude: latitude as number,
    longitude: longitude as number,
    accuracyMeters: safeAccuracy,
  };
}

function isStorageAlreadyExistsError(error: unknown): boolean {
  const msg =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message).toLowerCase()
      : '';
  const status =
    error && typeof error === 'object' && 'statusCode' in error
      ? Number((error as { statusCode: unknown }).statusCode)
      : 0;
  return status === 409 || msg.includes('already exists') || msg.includes('duplicate');
}

function isUniqueViolationError(error: unknown): boolean {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  return code === '23505';
}

async function resolveCloudBusinessId(
  client: SupabaseClient,
  ownerId: string,
  localProfileId: string,
  profileSyncStorage?: ProfileSyncStorageAdapter
): Promise<string | null> {
  const cached = await getCloudProfileIds(ownerId, localProfileId, {
    storage: profileSyncStorage,
  });
  if (cached?.cloudBusinessId && isCanonicalLowercaseUuid(cached.cloudBusinessId)) {
    return cached.cloudBusinessId;
  }

  const res = await client
    .from('ft_businesses')
    .select('id')
    .eq('owner_id', ownerId)
    .eq('local_id', localProfileId)
    .maybeSingle();

  if (!res.error && res.data && typeof res.data.id === 'string') {
    return res.data.id;
  }
  return null;
}

const inFlightEvidenceByOwner = new Map<string, Promise<EvidenceSyncProcessResult>>();

export async function enqueueCapturedPhotoEvidence(
  ownerId: string,
  photo: PhotoEvidence,
  options: {
    requirementStatus?: RequirementCompletionStatus;
    establishmentType?: string | null;
    businessLatitude?: number | null;
    businessLongitude?: number | null;
  } = {},
  deps: Pick<EvidenceSyncDependencies, 'storage' | 'now' | 'generateUuid'> = {}
): Promise<EvidenceSyncJob> {
  const storage = deps.storage ?? defaultStorage;
  const nowMs = deps.now ? deps.now() : Date.now();
  const genUuid = deps.generateUuid ?? (() => Crypto.randomUUID().toLowerCase());

  const all = await readAllEvidenceState(storage);
  const ownerBucket = ensureOwnerEvidenceBucket(all, ownerId);

  // Cancel any older unsynced pending job for the same requirement
  const reqKey = `${photo.assessmentId}:${photo.requirementId}`;
  for (const [jobId, existingJob] of Object.entries(ownerBucket.jobs)) {
    if (
      existingJob.localAssessmentId === photo.assessmentId &&
      existingJob.requirementId === photo.requirementId &&
      jobId !== photo.id &&
      existingJob.status !== 'synced'
    ) {
      delete ownerBucket.jobs[jobId];
    }
  }

  const existing = ownerBucket.jobs[photo.id];
  const fileUuid = existing?.fileUuid ?? genUuid().toLowerCase();
  const reqStatus: RequirementCompletionStatus =
    options.requirementStatus ??
    (photo.locationStatus === 'captured' ? 'captured' : 'location_unavailable');

  const locationContext = evaluateBusinessLocationContext({
    captureLatitude: photo.latitude,
    captureLongitude: photo.longitude,
    businessLatitude: options.businessLatitude,
    businessLongitude: options.businessLongitude,
    establishmentType: options.establishmentType,
  });

  const job: EvidenceSyncJob = {
    ownerId,
    localProfileId: photo.profileId,
    localAssessmentId: photo.assessmentId,
    localEvidenceId: photo.id,
    requirementId: photo.requirementId,
    response: 'captured',
    requirementStatus: reqStatus,
    reason: null,
    fileUuid,
    objectPath: existing?.objectPath ?? null,
    photoSnapshot: { ...photo },
    locationContext,
    status: existing?.status === 'synced' ? 'synced' : 'pending',
    attempts: 0,
    nextRetryAt: null,
    lastErrorCode: null,
    cloudEvidenceId: existing?.cloudEvidenceId ?? null,
    updatedAt: new Date(nowMs).toISOString(),
  };

  ownerBucket.latestByRequirement[reqKey] = photo.id;
  ownerBucket.jobs[photo.id] = job;
  await writeAllEvidenceState(storage, all);
  logDevSanitized('[Supabase][B08] Photo evidence upload queued.');
  return job;
}

export async function enqueueNonCapturedRequirementEvidence(
  ownerId: string,
  params: {
    localProfileId: string;
    localAssessmentId: string;
    requirementId: PhotoCategoryId;
    status: 'facility_unavailable' | 'not_applicable' | 'not_started';
    reasonText: string;
  },
  deps: Pick<EvidenceSyncDependencies, 'storage' | 'now'> = {}
): Promise<EvidenceSyncJob> {
  const storage = deps.storage ?? defaultStorage;
  const nowMs = deps.now ? deps.now() : Date.now();
  const all = await readAllEvidenceState(storage);
  const ownerBucket = ensureOwnerEvidenceBucket(all, ownerId);

  const reqKey = `${params.localAssessmentId}:${params.requirementId}`;
  const localEvidenceId = `req_${params.localAssessmentId}_${params.requirementId}_${nowMs}`;

  for (const [jobId, existingJob] of Object.entries(ownerBucket.jobs)) {
    if (
      existingJob.localAssessmentId === params.localAssessmentId &&
      existingJob.requirementId === params.requirementId &&
      existingJob.status !== 'synced'
    ) {
      delete ownerBucket.jobs[jobId];
    }
  }

  const job: EvidenceSyncJob = {
    ownerId,
    localProfileId: params.localProfileId,
    localAssessmentId: params.localAssessmentId,
    localEvidenceId,
    requirementId: params.requirementId,
    response: mapRequirementStatusToDbResponse(params.status),
    requirementStatus: params.status,
    reason: params.reasonText.trim() || null,
    fileUuid: null,
    objectPath: null,
    photoSnapshot: null,
    locationContext: null,
    status: 'pending',
    attempts: 0,
    nextRetryAt: null,
    lastErrorCode: null,
    cloudEvidenceId: null,
    updatedAt: new Date(nowMs).toISOString(),
  };

  ownerBucket.latestByRequirement[reqKey] = localEvidenceId;
  ownerBucket.jobs[localEvidenceId] = job;
  await writeAllEvidenceState(storage, all);
  return job;
}

export async function retireRequirementEvidence(
  ownerId: string,
  localProfileId: string,
  localAssessmentId: string,
  requirementId: PhotoCategoryId,
  keepLocalEvidenceId: string | null,
  deps: Pick<
    EvidenceSyncDependencies,
    'client' | 'isEnabled' | 'storage' | 'profileSyncStorage' | 'assessmentStorage'
  > = {}
): Promise<void> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevEvidenceSyncEnabled();
  if (!enabled) return;

  const storage = deps.storage ?? defaultStorage;
  const all = await readAllEvidenceState(storage);
  const ownerBucket = ensureOwnerEvidenceBucket(all, ownerId);

  for (const [jobId, job] of Object.entries(ownerBucket.jobs)) {
    if (
      job.localAssessmentId === localAssessmentId &&
      job.requirementId === requirementId &&
      jobId !== keepLocalEvidenceId &&
      job.status !== 'synced'
    ) {
      delete ownerBucket.jobs[jobId];
    }
  }
  await writeAllEvidenceState(storage, all);

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) return;

  const cloudBusinessId = await resolveCloudBusinessId(
    client,
    ownerId,
    localProfileId,
    deps.profileSyncStorage
  );
  const cloudAssessmentId = await getCachedCloudAssessmentId(
    ownerId,
    localAssessmentId,
    { storage: deps.assessmentStorage }
  );

  if (!cloudBusinessId || !cloudAssessmentId) return;

  try {
    await client.rpc('ft_retire_evidence_v1', {
      p_business_id: cloudBusinessId,
      p_assessment_id: cloudAssessmentId,
      p_requirement_id: requirementId,
      p_keep_local_id: keepLocalEvidenceId,
    });
  } catch {
    // Best-effort non-blocking retirement
  }
}

export async function getOwnerEvidenceSyncState(
  ownerId: string,
  deps: Pick<EvidenceSyncDependencies, 'storage'> = {}
): Promise<OwnerEvidenceSyncState> {
  const storage = deps.storage ?? defaultStorage;
  const all = await readAllEvidenceState(storage);
  return all[ownerId] ?? { latestByRequirement: {}, jobs: {} };
}

async function markEvidenceFailed(
  storage: ProfileSyncStorageAdapter,
  ownerId: string,
  localEvidenceId: string,
  errorCode: string,
  nowFn: () => number
): Promise<'failed'> {
  const failNow = nowFn();
  const all = await readAllEvidenceState(storage);
  const job = ensureOwnerEvidenceBucket(all, ownerId).jobs[localEvidenceId];
  if (job) {
    const nextAttempts = job.attempts + 1;
    job.attempts = nextAttempts;
    if (job.status !== 'metadata_pending') {
      job.status = 'failed';
    }
    job.lastErrorCode = errorCode;
    job.nextRetryAt =
      nextAttempts < MAX_EVIDENCE_SYNC_ATTEMPTS
        ? failNow + computeProfileSyncBackoffMs(nextAttempts - 1)
        : null;
    job.updatedAt = new Date(failNow).toISOString();
    await writeAllEvidenceState(storage, all);
  }
  logDevSanitized(`[Supabase][B08] Evidence sync failed: ${errorCode}`);
  return 'failed';
}

async function processSingleEvidenceJob(
  client: SupabaseClient,
  ownerId: string,
  job: EvidenceSyncJob,
  cloudBusinessId: string,
  cloudAssessmentId: string,
  storage: ProfileSyncStorageAdapter,
  deps: EvidenceSyncDependencies
): Promise<'synced' | 'failed'> {
  const nowFn = deps.now ?? Date.now;
  const readBytes = deps.readFileArrayBuffer ?? defaultReadFileArrayBuffer;
  const hashFn = deps.computeSha256Hex ?? defaultComputeSha256Hex;

  const all = await readAllEvidenceState(storage);
  const ownerBucket = ensureOwnerEvidenceBucket(all, ownerId);
  const currentJob = ownerBucket.jobs[job.localEvidenceId];
  if (!currentJob) return 'failed';

  // Outdated upload protection: if a newer job replaced this requirement, drop this stale job
  const reqKey = `${currentJob.localAssessmentId}:${currentJob.requirementId}`;
  const latestId = ownerBucket.latestByRequirement[reqKey];
  if (latestId && latestId !== currentJob.localEvidenceId) {
    delete ownerBucket.jobs[currentJob.localEvidenceId];
    await writeAllEvidenceState(storage, all);
    return 'synced';
  }

  let targetObjectPath = currentJob.objectPath;
  let sha256Hex = currentJob.photoSnapshot?.sha256 ?? '';
  let actualSizeBytes = currentJob.photoSnapshot?.fileSize ?? 0;

  if (currentJob.response === 'captured') {
    const photo = currentJob.photoSnapshot;
    if (!photo || !currentJob.fileUuid) {
      return await markEvidenceFailed(
        storage,
        ownerId,
        currentJob.localEvidenceId,
        'missing_photo_snapshot',
        nowFn
      );
    }

    if (currentJob.status !== 'metadata_pending' || !targetObjectPath) {
      currentJob.status = 'uploading';
      currentJob.updatedAt = new Date(nowFn()).toISOString();
      await writeAllEvidenceState(storage, all);

      let buffer: ArrayBuffer;
      try {
        buffer = await readBytes(photo.localFileReference);
      } catch {
        return await markEvidenceFailed(
          storage,
          ownerId,
          currentJob.localEvidenceId,
          'missing_local_file',
          nowFn
        );
      }

      actualSizeBytes = buffer.byteLength;
      if (actualSizeBytes <= 0 || actualSizeBytes > FOODTRUST_STORAGE_MAX_BYTES) {
        return await markEvidenceFailed(
          storage,
          ownerId,
          currentJob.localEvidenceId,
          'invalid_size_bytes',
          nowFn
        );
      }

      const header = new Uint8Array(buffer.slice(0, 8));
      if (!isValidDocumentMagicBytes(header, 'image/jpeg')) {
        return await markEvidenceFailed(
          storage,
          ownerId,
          currentJob.localEvidenceId,
          'corrupted_jpeg',
          nowFn
        );
      }

      if (!/^[a-f0-9]{64}$/.test(sha256Hex)) {
        sha256Hex = await hashFn(buffer);
      }

      const keyRes = buildPremisesEvidenceObjectKey({
        sessionUid: ownerId,
        cloudBusinessId,
        cloudAssessmentId,
        fileUuid: currentJob.fileUuid,
        mimeType: 'image/jpeg',
        sizeBytes: actualSizeBytes,
      });

      if (!keyRes.ok || !keyRes.objectPath) {
        return await markEvidenceFailed(
          storage,
          ownerId,
          currentJob.localEvidenceId,
          keyRes.errorCode ?? 'invalid_object_key',
          nowFn
        );
      }
      targetObjectPath = keyRes.objectPath;

      const uploadRes = await client.storage
        .from('premises-evidence')
        .upload(targetObjectPath, buffer, {
          contentType: 'image/jpeg',
          upsert: false,
        });

      if (uploadRes.error) {
        if (isStorageAlreadyExistsError(uploadRes.error)) {
          const prefix = `${ownerId}/${cloudBusinessId}/${cloudAssessmentId}`;
          const fileName = targetObjectPath.split('/').pop() ?? '';
          const listRes = await client.storage
            .from('premises-evidence')
            .list(prefix, { search: fileName });
          const found = (listRes.data ?? []).some((item) => item.name === fileName);
          if (!found) {
            return await markEvidenceFailed(
              storage,
              ownerId,
              currentJob.localEvidenceId,
              'storage_conflict_unverified',
              nowFn
            );
          }
        } else {
          return await markEvidenceFailed(
            storage,
            ownerId,
            currentJob.localEvidenceId,
            classifySyncError(uploadRes.error),
            nowFn
          );
        }
      }

      // Check again if superseded while upload was in flight
      const midAll = await readAllEvidenceState(storage);
      const midBucket = ensureOwnerEvidenceBucket(midAll, ownerId);
      if (
        midBucket.latestByRequirement[reqKey] &&
        midBucket.latestByRequirement[reqKey] !== currentJob.localEvidenceId
      ) {
        delete midBucket.jobs[currentJob.localEvidenceId];
        await writeAllEvidenceState(storage, midAll);
        return 'synced';
      }

      const midJob = midBucket.jobs[currentJob.localEvidenceId];
      if (midJob) {
        midJob.status = 'metadata_pending';
        midJob.objectPath = targetObjectPath;
        if (midJob.photoSnapshot) {
          midJob.photoSnapshot = {
            ...midJob.photoSnapshot,
            sha256: sha256Hex,
            fileSize: actualSizeBytes,
          };
        }
        midJob.updatedAt = new Date(nowFn()).toISOString();
        await writeAllEvidenceState(storage, midAll);
      }
    }
  } else {
    targetObjectPath = null;
  }

  const photo = currentJob.photoSnapshot;
  const coords = normalizeEvidenceCoordinates(
    photo?.latitude,
    photo?.longitude,
    photo?.accuracyMeters
  );

  const insertPayload = {
    owner_id: ownerId,
    business_id: cloudBusinessId,
    local_id: currentJob.localEvidenceId,
    assessment_id: cloudAssessmentId,
    requirement_id: currentJob.requirementId,
    response: currentJob.response,
    requirement_status: currentJob.requirementStatus,
    evidence_status: photo?.evidenceStatus ?? 'SAVED_LOCALLY',
    reason: currentJob.reason,
    bucket: currentJob.response === 'captured' ? 'premises-evidence' : null,
    object_path: currentJob.response === 'captured' ? targetObjectPath : null,
    thumbnail_path: null,
    captured_at: currentJob.response === 'captured' ? photo?.capturedAtUtc ?? null : null,
    location_status: photo?.locationStatus ?? null,
    latitude: coords.latitude,
    longitude: coords.longitude,
    accuracy_m: coords.accuracyMeters,
    location_at: coords.latitude !== null ? photo?.locationCapturedAtUtc ?? null : null,
    sha256: currentJob.response === 'captured' && /^[a-f0-9]{64}$/.test(sha256Hex) ? sha256Hex : null,
    metadata: {
      captureSource: photo?.captureSource ?? null,
      locationPrecision: photo?.locationPrecision ?? null,
      locationAccuracyTier: photo?.locationAccuracyTier ?? null,
      isStaleLocation: photo?.isStaleLocation ?? null,
      width: photo?.width ?? null,
      height: photo?.height ?? null,
      locationContext: currentJob.locationContext,
      superseded: false,
    },
  };

  const insertRes = await client
    .from('ft_evidence')
    .insert(insertPayload)
    .select('id')
    .single();

  let cloudEvidenceId: string | null = null;
  if (insertRes.error) {
    if (isUniqueViolationError(insertRes.error)) {
      const existingRow = await client
        .from('ft_evidence')
        .select('id')
        .eq('owner_id', ownerId)
        .eq('local_id', currentJob.localEvidenceId)
        .maybeSingle();
      if (!existingRow.error && existingRow.data?.id) {
        cloudEvidenceId = String(existingRow.data.id);
      } else {
        return await markEvidenceFailed(
          storage,
          ownerId,
          currentJob.localEvidenceId,
          classifySyncError(insertRes.error),
          nowFn
        );
      }
    } else {
      return await markEvidenceFailed(
        storage,
        ownerId,
        currentJob.localEvidenceId,
        classifySyncError(insertRes.error),
        nowFn
      );
    }
  } else if (insertRes.data?.id) {
    cloudEvidenceId = String(insertRes.data.id);
  }

  // Retire older synced rows for this requirement if any
  try {
    await client.rpc('ft_retire_evidence_v1', {
      p_business_id: cloudBusinessId,
      p_assessment_id: cloudAssessmentId,
      p_requirement_id: currentJob.requirementId,
      p_keep_local_id: currentJob.localEvidenceId,
    });
  } catch {
    // Non-fatal if lifecycle RPC is not yet deployed
  }

  const doneAll = await readAllEvidenceState(storage);
  const doneJob = ensureOwnerEvidenceBucket(doneAll, ownerId).jobs[
    currentJob.localEvidenceId
  ];
  if (doneJob) {
    doneJob.status = 'synced';
    doneJob.attempts = 0;
    doneJob.nextRetryAt = null;
    doneJob.lastErrorCode = null;
    doneJob.cloudEvidenceId = cloudEvidenceId;
    doneJob.objectPath = targetObjectPath;
    doneJob.updatedAt = new Date(nowFn()).toISOString();
    await writeAllEvidenceState(storage, doneAll);
  }
  logDevSanitized('[Supabase][B08] Evidence sync succeeded.');
  return 'synced';
}

async function runEvidenceProcessForOwner(
  ownerId: string,
  client: SupabaseClient,
  deps: EvidenceSyncDependencies
): Promise<EvidenceSyncProcessResult> {
  const storage = deps.storage ?? defaultStorage;
  const nowFn = deps.now ?? Date.now;

  let synced = 0;
  let failed = 0;

  // Recover jobs stuck in 'uploading' after unexpected app termination
  const initialAll = await readAllEvidenceState(storage);
  const initialBucket = ensureOwnerEvidenceBucket(initialAll, ownerId);
  let recovered = false;
  for (const job of Object.values(initialBucket.jobs)) {
    if (job.status === 'uploading') {
      job.status = 'pending';
      recovered = true;
    }
  }
  if (recovered) {
    await writeAllEvidenceState(storage, initialAll);
  }

  const currentAll = await readAllEvidenceState(storage);
  const currentBucket = ensureOwnerEvidenceBucket(currentAll, ownerId);

  // Sequential processing avoids loading multiple full-res images into memory on low-end Android
  for (const job of Object.values(currentBucket.jobs)) {
    const canProcess =
      job.status === 'pending' ||
      job.status === 'waiting_for_profile' ||
      job.status === 'waiting_for_assessment' ||
      job.status === 'metadata_pending' ||
      (job.status === 'failed' && job.attempts < MAX_EVIDENCE_SYNC_ATTEMPTS);

    if (!canProcess || (job.nextRetryAt !== null && job.nextRetryAt > nowFn())) {
      continue;
    }

    const cloudBusinessId = await resolveCloudBusinessId(
      client,
      ownerId,
      job.localProfileId,
      deps.profileSyncStorage
    );
    if (!cloudBusinessId) {
      job.status = 'waiting_for_profile';
      job.updatedAt = new Date(nowFn()).toISOString();
      await writeAllEvidenceState(storage, currentAll);
      continue;
    }

    let cloudAssessmentId: string;
    try {
      cloudAssessmentId = await resolveOrCreateCloudAssessment(
        client,
        ownerId,
        cloudBusinessId,
        job.localAssessmentId,
        {},
        { storage: deps.assessmentStorage, now: nowFn }
      );
    } catch {
      job.status = 'waiting_for_assessment';
      job.updatedAt = new Date(nowFn()).toISOString();
      await writeAllEvidenceState(storage, currentAll);
      continue;
    }

    const outcome = await processSingleEvidenceJob(
      client,
      ownerId,
      job,
      cloudBusinessId,
      cloudAssessmentId,
      storage,
      deps
    );
    if (outcome === 'synced') {
      synced += 1;
    } else {
      failed += 1;
    }
  }

  return { synced, failed };
}

export async function processPendingEvidenceSync(
  deps: EvidenceSyncDependencies = {}
): Promise<EvidenceSyncProcessResult> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevEvidenceSyncEnabled();
  if (!enabled) {
    return { synced: 0, failed: 0, skippedReason: 'disabled' };
  }

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return { synced: 0, failed: 0, skippedReason: 'unconfigured' };
  }

  let ownerId: string | null = null;
  try {
    const { data, error } = await client.auth.getSession();
    if (!error && data.session?.user?.id) {
      ownerId = data.session.user.id;
    }
  } catch {
    ownerId = null;
  }

  if (!ownerId) {
    return { synced: 0, failed: 0, skippedReason: 'no_session' };
  }

  const existing = inFlightEvidenceByOwner.get(ownerId);
  if (existing) {
    return existing;
  }

  const promise = runEvidenceProcessForOwner(ownerId, client, deps).finally(() => {
    inFlightEvidenceByOwner.delete(ownerId);
  });
  inFlightEvidenceByOwner.set(ownerId, promise);
  return promise;
}

export async function enqueueAndFlushCapturedPhotoEvidence(
  photo: PhotoEvidence,
  options: {
    requirementStatus?: RequirementCompletionStatus;
    establishmentType?: string | null;
    businessLatitude?: number | null;
    businessLongitude?: number | null;
  } = {},
  deps: EvidenceSyncDependencies = {}
): Promise<EvidenceSyncProcessResult> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevEvidenceSyncEnabled();
  if (!enabled) {
    return { synced: 0, failed: 0, skippedReason: 'disabled' };
  }

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return { synced: 0, failed: 0, skippedReason: 'unconfigured' };
  }

  let ownerId: string | null = null;
  try {
    const { data } = await client.auth.getSession();
    ownerId = data.session?.user?.id ?? null;
  } catch {
    ownerId = null;
  }

  if (!ownerId) {
    return { synced: 0, failed: 0, skippedReason: 'no_session' };
  }

  await enqueueCapturedPhotoEvidence(ownerId, photo, options, deps);
  return processPendingEvidenceSync({ ...deps, client });
}

export async function resolveEvidencePreviewUri(
  photo: PhotoEvidence,
  deps: Pick<EvidenceSyncDependencies, 'client' | 'isEnabled' | 'storage'> & {
    localFileExists?: (uri: string) => boolean;
  } = {}
): Promise<{ source: 'local' | 'signed_cloud' | 'unavailable'; uri: string | null }> {
  const existsFn =
    deps.localFileExists ??
    ((uri: string) => {
      try {
        return new File(uri).exists;
      } catch {
        return false;
      }
    });

  if (photo.localFileReference && existsFn(photo.localFileReference)) {
    return { source: 'local', uri: photo.localFileReference };
  }

  const enabled = deps.isEnabled ? deps.isEnabled() : isDevEvidenceSyncEnabled();
  if (!enabled) return { source: 'unavailable', uri: null };

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) return { source: 'unavailable', uri: null };

  try {
    const { data } = await client.auth.getSession();
    const ownerId = data.session?.user?.id;
    if (!ownerId) return { source: 'unavailable', uri: null };

    const ownerState = await getOwnerEvidenceSyncState(ownerId, {
      storage: deps.storage,
    });
    const job = ownerState.jobs[photo.id];
    if (!job || job.status !== 'synced' || !job.objectPath) {
      return { source: 'unavailable', uri: null };
    }

    const signed = await client.storage
      .from('premises-evidence')
      .createSignedUrl(job.objectPath, 60);
    if (signed.error || !signed.data?.signedUrl) {
      return { source: 'unavailable', uri: null };
    }
    return { source: 'signed_cloud', uri: signed.data.signedUrl };
  } catch {
    return { source: 'unavailable', uri: null };
  }
}

let evidenceAppStateSub: ReturnType<typeof AppState.addEventListener> | null = null;

export function registerEvidenceSyncAppStateListener(): () => void {
  if (evidenceAppStateSub || Platform.OS === 'web') {
    return cleanupEvidenceSyncAppStateListener;
  }
  evidenceAppStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active' && isDevEvidenceSyncEnabled()) {
      void processPendingEvidenceSync().catch(() => {});
    }
  });
  return cleanupEvidenceSyncAppStateListener;
}

export function cleanupEvidenceSyncAppStateListener(): void {
  if (evidenceAppStateSub) {
    evidenceAppStateSub.remove();
    evidenceAppStateSub = null;
  }
}

export function resetEvidenceSyncForTests(): void {
  cleanupEvidenceSyncAppStateListener();
  inFlightEvidenceByOwner.clear();
}
