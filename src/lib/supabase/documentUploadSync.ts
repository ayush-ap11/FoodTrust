import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import { isDevDocumentSyncEnabled } from '../../config/environment';
import { DOCUMENT_SYNC_STATE_KEY } from '../../storage/keys';
import type {
  DocumentCategory,
  RegistrationRecord,
  StoredDocumentMeta,
} from '../../types/registration';
import { validateDocumentCandidate } from '../../utils/registrationValidation';
import { getSupabaseClient } from './client';
import {
  computeProfileSyncBackoffMs,
  getCloudProfileIds,
  type ProfileSyncStorageAdapter,
} from './profileSyncQueue';
import { classifySyncError, ProfileSyncError } from './profileSyncRepository';
import { syncRegistrationToCloud } from './registrationSync';
import {
  buildDocumentObjectKey,
  FOODTRUST_STORAGE_MAX_BYTES,
  isCanonicalLowercaseUuid,
} from './storage';

export type DocumentUploadStatus =
  | 'pending'
  | 'waiting_for_profile'
  | 'uploading'
  | 'metadata_pending'
  | 'synced'
  | 'failed';

export const MAX_DOCUMENT_SYNC_ATTEMPTS = 5;

export interface DocumentUploadJob {
  ownerId: string;
  localProfileId: string;
  localDocumentId: string;
  fileUuid: string;
  bucket: 'registration-documents' | 'training-certificates';
  objectPath: string | null;
  documentMeta: StoredDocumentMeta;
  status: DocumentUploadStatus;
  attempts: number;
  nextRetryAt: number | null;
  lastErrorCode: string | null;
  cloudDocumentId: string | null;
  updatedAt: string;
}

export interface RegistrationSyncJob {
  ownerId: string;
  localProfileId: string;
  registrationSnapshot: RegistrationRecord;
  status: 'pending' | 'waiting_for_profile' | 'syncing' | 'synced' | 'failed';
  attempts: number;
  nextRetryAt: number | null;
  lastErrorCode: string | null;
  cloudRegistrationId: string | null;
  updatedAt: string;
}

export interface OwnerDocumentSyncState {
  registrations: Record<string, RegistrationSyncJob>;
  documents: Record<string, DocumentUploadJob>;
}

export type AllDocumentSyncState = Record<string, OwnerDocumentSyncState>;

export interface DocumentSyncDependencies {
  client?: SupabaseClient | null;
  isEnabled?: () => boolean;
  storage?: ProfileSyncStorageAdapter;
  profileSyncStorage?: ProfileSyncStorageAdapter;
  now?: () => number;
  generateUuid?: () => string;
  readFileArrayBuffer?: (fileUri: string) => Promise<ArrayBuffer>;
}

export interface DocumentSyncProcessResult {
  registrationsSynced: number;
  documentsSynced: number;
  failed: number;
  skippedReason?: 'disabled' | 'unconfigured' | 'no_session';
}

const defaultStorage: ProfileSyncStorageAdapter = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
};

export function mapDocumentCategoryToBucket(
  category: DocumentCategory
): 'registration-documents' | 'training-certificates' {
  return category === 'fostac_certificate'
    ? 'training-certificates'
    : 'registration-documents';
}

function logDevSanitized(message: string): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log(message);
  }
}

async function readAllDocState(
  storage: ProfileSyncStorageAdapter
): Promise<AllDocumentSyncState> {
  try {
    const raw = await storage.getItem(DOCUMENT_SYNC_STATE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as AllDocumentSyncState;
  } catch {
    return {};
  }
}

async function writeAllDocState(
  storage: ProfileSyncStorageAdapter,
  state: AllDocumentSyncState
): Promise<void> {
  await storage.setItem(DOCUMENT_SYNC_STATE_KEY, JSON.stringify(state));
}

function ensureOwnerDocBucket(
  all: AllDocumentSyncState,
  ownerId: string
): OwnerDocumentSyncState {
  if (!all[ownerId]) {
    all[ownerId] = { registrations: {}, documents: {} };
  }
  return all[ownerId];
}

async function defaultReadFileArrayBuffer(fileUri: string): Promise<ArrayBuffer> {
  const file = new File(fileUri);
  if (!file.exists) {
    throw new ProfileSyncError('unknown', 'Document file does not exist.');
  }
  return file.arrayBuffer();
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

const inFlightDocSyncByOwner = new Map<string, Promise<DocumentSyncProcessResult>>();

export async function enqueueRegistrationSync(
  ownerId: string,
  record: RegistrationRecord,
  deps: Pick<DocumentSyncDependencies, 'storage' | 'now'> = {}
): Promise<RegistrationSyncJob> {
  const storage = deps.storage ?? defaultStorage;
  const nowMs = deps.now ? deps.now() : Date.now();
  const all = await readAllDocState(storage);
  const bucket = ensureOwnerDocBucket(all, ownerId);
  const existing = bucket.registrations[record.profileId];

  const job: RegistrationSyncJob = {
    ownerId,
    localProfileId: record.profileId,
    registrationSnapshot: JSON.parse(JSON.stringify(record)) as RegistrationRecord,
    status: 'pending',
    attempts: 0,
    nextRetryAt: null,
    lastErrorCode: null,
    cloudRegistrationId: existing?.cloudRegistrationId ?? null,
    updatedAt: new Date(nowMs).toISOString(),
  };

  bucket.registrations[record.profileId] = job;
  await writeAllDocState(storage, all);
  return job;
}

export async function enqueueDocumentUpload(
  ownerId: string,
  doc: StoredDocumentMeta,
  deps: Pick<DocumentSyncDependencies, 'storage' | 'now' | 'generateUuid'> = {}
): Promise<DocumentUploadJob> {
  const storage = deps.storage ?? defaultStorage;
  const nowMs = deps.now ? deps.now() : Date.now();
  const genUuid = deps.generateUuid ?? (() => Crypto.randomUUID().toLowerCase());

  const all = await readAllDocState(storage);
  const ownerState = ensureOwnerDocBucket(all, ownerId);
  const existing = ownerState.documents[doc.id];

  const fileUuid = existing?.fileUuid ?? genUuid().toLowerCase();
  const bucket = mapDocumentCategoryToBucket(doc.category);

  const job: DocumentUploadJob = {
    ownerId,
    localProfileId: doc.profileId,
    localDocumentId: doc.id,
    fileUuid,
    bucket,
    objectPath: existing?.objectPath ?? null,
    documentMeta: { ...doc },
    status: existing?.status === 'synced' ? 'synced' : 'pending',
    attempts: 0,
    nextRetryAt: null,
    lastErrorCode: null,
    cloudDocumentId: existing?.cloudDocumentId ?? null,
    updatedAt: new Date(nowMs).toISOString(),
  };

  ownerState.documents[doc.id] = job;
  await writeAllDocState(storage, all);
  logDevSanitized('[Supabase][B07] Document upload queued.');
  return job;
}

export async function getOwnerDocumentSyncState(
  ownerId: string,
  deps: Pick<DocumentSyncDependencies, 'storage'> = {}
): Promise<OwnerDocumentSyncState> {
  const storage = deps.storage ?? defaultStorage;
  const all = await readAllDocState(storage);
  return all[ownerId] ?? { registrations: {}, documents: {} };
}

export async function retireCloudDocument(
  ownerId: string,
  localProfileId: string,
  localDocumentId: string,
  deps: Pick<
    DocumentSyncDependencies,
    'client' | 'isEnabled' | 'storage' | 'profileSyncStorage'
  > = {}
): Promise<void> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevDocumentSyncEnabled();
  if (!enabled) return;

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) return;

  const storage = deps.storage ?? defaultStorage;
  const all = await readAllDocState(storage);
  const ownerState = ensureOwnerDocBucket(all, ownerId);
  const job = ownerState.documents[localDocumentId];

  // Remove unsynced local queue job immediately
  if (job && job.status !== 'synced') {
    delete ownerState.documents[localDocumentId];
    await writeAllDocState(storage, all);
    return;
  }

  const cloudBusinessId = await resolveCloudBusinessId(
    client,
    ownerId,
    localProfileId,
    deps.profileSyncStorage
  );
  if (!cloudBusinessId) return;

  try {
    await client.rpc('ft_retire_document_v1', {
      p_business_id: cloudBusinessId,
      p_local_document_id: localDocumentId,
    });
  } catch {
    // Non-blocking best-effort retirement
  }
}

async function processSingleDocumentJob(
  client: SupabaseClient,
  ownerId: string,
  job: DocumentUploadJob,
  cloudBusinessId: string,
  cloudRegistrationId: string | null,
  storage: ProfileSyncStorageAdapter,
  deps: DocumentSyncDependencies
): Promise<'synced' | 'failed'> {
  const nowFn = deps.now ?? Date.now;
  const readBytes = deps.readFileArrayBuffer ?? defaultReadFileArrayBuffer;

  const all = await readAllDocState(storage);
  const ownerState = ensureOwnerDocBucket(all, ownerId);
  const currentJob = ownerState.documents[job.localDocumentId];
  if (!currentJob) return 'failed';

  // Step 1: If metadata_pending, skip Storage upload and retry metadata insert only!
  let targetObjectPath = currentJob.objectPath;
  let normalizedMime = currentJob.documentMeta.mimeType;
  let actualSizeBytes = currentJob.documentMeta.sizeBytes;

  if (currentJob.status !== 'metadata_pending' || !targetObjectPath) {
    currentJob.status = 'uploading';
    currentJob.updatedAt = new Date(nowFn()).toISOString();
    await writeAllDocState(storage, all);

    // Read binary as ArrayBuffer & validate actual bytes + magic signature
    let buffer: ArrayBuffer;
    try {
      buffer = await readBytes(currentJob.documentMeta.fileUri);
    } catch {
      return await markDocFailed(
        storage,
        ownerId,
        currentJob.localDocumentId,
        'file_unreadable',
        nowFn
      );
    }

    actualSizeBytes = buffer.byteLength;
    if (actualSizeBytes <= 0 || actualSizeBytes > FOODTRUST_STORAGE_MAX_BYTES) {
      return await markDocFailed(
        storage,
        ownerId,
        currentJob.localDocumentId,
        'invalid_size_bytes',
        nowFn
      );
    }

    const headerBytes = new Uint8Array(buffer.slice(0, 8));
    const validation = validateDocumentCandidate({
      name: currentJob.documentMeta.displayName,
      mimeType: currentJob.documentMeta.mimeType,
      sizeBytes: actualSizeBytes,
      headerBytes,
    });

    if (!validation.valid || !validation.normalizedMime) {
      return await markDocFailed(
        storage,
        ownerId,
        currentJob.localDocumentId,
        validation.errorCode ?? 'unsupported_type',
        nowFn
      );
    }
    normalizedMime = validation.normalizedMime;

    const keyResult = buildDocumentObjectKey({
      bucket: currentJob.bucket,
      sessionUid: ownerId,
      cloudBusinessId,
      fileUuid: currentJob.fileUuid,
      mimeType: normalizedMime,
      sizeBytes: actualSizeBytes,
    });

    if (!keyResult.ok || !keyResult.objectPath) {
      return await markDocFailed(
        storage,
        ownerId,
        currentJob.localDocumentId,
        keyResult.errorCode ?? 'invalid_object_key',
        nowFn
      );
    }
    targetObjectPath = keyResult.objectPath;

    const uploadRes = await client.storage
      .from(currentJob.bucket)
      .upload(targetObjectPath, buffer, {
        contentType: normalizedMime,
        upsert: false,
      });

    if (uploadRes.error) {
      if (isStorageAlreadyExistsError(uploadRes.error)) {
        // Verify expected object exists under owner/business prefix before proceeding
        const prefix = `${ownerId}/${cloudBusinessId}`;
        const fileName = targetObjectPath.split('/').pop() ?? '';
        const listRes = await client.storage
          .from(currentJob.bucket)
          .list(prefix, { search: fileName });
        const found = (listRes.data ?? []).some((item) => item.name === fileName);
        if (!found) {
          return await markDocFailed(
            storage,
            ownerId,
            currentJob.localDocumentId,
            'storage_conflict_unverified',
            nowFn
          );
        }
      } else {
        return await markDocFailed(
          storage,
          ownerId,
          currentJob.localDocumentId,
          classifySyncError(uploadRes.error),
          nowFn
        );
      }
    }

    // Persist metadata_pending immediately after storage upload succeeds
    const midAll = await readAllDocState(storage);
    const midJob = ensureOwnerDocBucket(midAll, ownerId).documents[currentJob.localDocumentId];
    if (midJob) {
      midJob.status = 'metadata_pending';
      midJob.objectPath = targetObjectPath;
      midJob.documentMeta = {
        ...midJob.documentMeta,
        mimeType: normalizedMime,
        sizeBytes: actualSizeBytes,
      };
      midJob.updatedAt = new Date(nowFn()).toISOString();
      await writeAllDocState(storage, midAll);
    }
  }

  // Step 2: Insert metadata into ft_documents
  const insertRes = await client
    .from('ft_documents')
    .insert({
      owner_id: ownerId,
      business_id: cloudBusinessId,
      local_id: currentJob.localDocumentId,
      kind: currentJob.documentMeta.category,
      registration_id: cloudRegistrationId,
      original_name: null,
      client_status: currentJob.documentMeta.verificationStatus,
      metadata: {
        category: currentJob.documentMeta.category,
        superseded: false,
      },
      bucket: currentJob.bucket,
      object_path: targetObjectPath,
      mime: normalizedMime,
      size_bytes: actualSizeBytes,
    })
    .select('id')
    .single();

  let cloudDocumentId: string | null = null;
  if (insertRes.error) {
    if (isUniqueViolationError(insertRes.error)) {
      const existingMeta = await client
        .from('ft_documents')
        .select('id')
        .eq('owner_id', ownerId)
        .eq('local_id', currentJob.localDocumentId)
        .maybeSingle();
      if (!existingMeta.error && existingMeta.data?.id) {
        cloudDocumentId = String(existingMeta.data.id);
      } else {
        return await markDocFailed(
          storage,
          ownerId,
          currentJob.localDocumentId,
          classifySyncError(insertRes.error),
          nowFn
        );
      }
    } else {
      return await markDocFailed(
        storage,
        ownerId,
        currentJob.localDocumentId,
        classifySyncError(insertRes.error),
        nowFn
      );
    }
  } else if (insertRes.data?.id) {
    cloudDocumentId = String(insertRes.data.id);
  }

  const doneAll = await readAllDocState(storage);
  const doneJob = ensureOwnerDocBucket(doneAll, ownerId).documents[currentJob.localDocumentId];
  if (doneJob) {
    doneJob.status = 'synced';
    doneJob.attempts = 0;
    doneJob.nextRetryAt = null;
    doneJob.lastErrorCode = null;
    doneJob.cloudDocumentId = cloudDocumentId;
    doneJob.objectPath = targetObjectPath;
    doneJob.updatedAt = new Date(nowFn()).toISOString();
    await writeAllDocState(storage, doneAll);
  }
  logDevSanitized('[Supabase][B07] Document upload and metadata sync succeeded.');
  return 'synced';
}

async function markDocFailed(
  storage: ProfileSyncStorageAdapter,
  ownerId: string,
  localDocumentId: string,
  errorCode: string,
  nowFn: () => number
): Promise<'failed'> {
  const failNow = nowFn();
  const all = await readAllDocState(storage);
  const job = ensureOwnerDocBucket(all, ownerId).documents[localDocumentId];
  if (job) {
    const nextAttempts = job.attempts + 1;
    job.attempts = nextAttempts;
    if (job.status !== 'metadata_pending') {
      job.status = 'failed';
    }
    job.lastErrorCode = errorCode;
    job.nextRetryAt =
      nextAttempts < MAX_DOCUMENT_SYNC_ATTEMPTS
        ? failNow + computeProfileSyncBackoffMs(nextAttempts - 1)
        : null;
    job.updatedAt = new Date(failNow).toISOString();
    await writeAllDocState(storage, all);
  }
  logDevSanitized(`[Supabase][B07] Document sync failed: ${errorCode}`);
  return 'failed';
}

async function runDocProcessForOwner(
  ownerId: string,
  client: SupabaseClient,
  deps: DocumentSyncDependencies
): Promise<DocumentSyncProcessResult> {
  const storage = deps.storage ?? defaultStorage;
  const nowFn = deps.now ?? Date.now;

  let registrationsSynced = 0;
  let documentsSynced = 0;
  let failed = 0;

  // Recover jobs stuck in 'uploading' or 'syncing' after app restart
  const initialAll = await readAllDocState(storage);
  const initialOwner = ensureOwnerDocBucket(initialAll, ownerId);
  let recovered = false;
  for (const regJob of Object.values(initialOwner.registrations)) {
    if (regJob.status === 'syncing') {
      regJob.status = 'pending';
      recovered = true;
    }
  }
  for (const docJob of Object.values(initialOwner.documents)) {
    if (docJob.status === 'uploading') {
      docJob.status = 'pending';
      recovered = true;
    }
  }
  if (recovered) {
    await writeAllDocState(storage, initialAll);
  }

  // 1. Process pending/waiting registrations
  const stateAfterRecover = await readAllDocState(storage);
  const ownerBucket = ensureOwnerDocBucket(stateAfterRecover, ownerId);
  const nowMs = nowFn();

  for (const regJob of Object.values(ownerBucket.registrations)) {
    if (
      (regJob.status === 'pending' ||
        regJob.status === 'waiting_for_profile' ||
        (regJob.status === 'failed' && regJob.attempts < MAX_DOCUMENT_SYNC_ATTEMPTS)) &&
      (regJob.nextRetryAt === null || regJob.nextRetryAt <= nowMs)
    ) {
      const cloudBusinessId = await resolveCloudBusinessId(
        client,
        ownerId,
        regJob.localProfileId,
        deps.profileSyncStorage
      );
      if (!cloudBusinessId) {
        regJob.status = 'waiting_for_profile';
        regJob.updatedAt = new Date(nowFn()).toISOString();
        await writeAllDocState(storage, stateAfterRecover);
        continue;
      }

      regJob.status = 'syncing';
      await writeAllDocState(storage, stateAfterRecover);

      try {
        const cloudRegId = await syncRegistrationToCloud(
          client,
          ownerId,
          cloudBusinessId,
          regJob.registrationSnapshot
        );
        const postAll = await readAllDocState(storage);
        const postReg = ensureOwnerDocBucket(postAll, ownerId).registrations[
          regJob.localProfileId
        ];
        if (postReg) {
          postReg.status = 'synced';
          postReg.attempts = 0;
          postReg.nextRetryAt = null;
          postReg.lastErrorCode = null;
          postReg.cloudRegistrationId = cloudRegId;
          postReg.updatedAt = new Date(nowFn()).toISOString();
          await writeAllDocState(storage, postAll);
        }
        registrationsSynced += 1;
      } catch (err) {
        const errCode = classifySyncError(err);
        const failNow = nowFn();
        const postAll = await readAllDocState(storage);
        const postReg = ensureOwnerDocBucket(postAll, ownerId).registrations[
          regJob.localProfileId
        ];
        if (postReg) {
          const nextAttempts = postReg.attempts + 1;
          postReg.attempts = nextAttempts;
          postReg.status = 'failed';
          postReg.lastErrorCode = errCode;
          postReg.nextRetryAt =
            nextAttempts < MAX_DOCUMENT_SYNC_ATTEMPTS
              ? failNow + computeProfileSyncBackoffMs(nextAttempts - 1)
              : null;
          postReg.updatedAt = new Date(failNow).toISOString();
          await writeAllDocState(storage, postAll);
        }
        failed += 1;
      }
    }
  }

  // 2. Process pending/waiting/metadata_pending documents
  const docState = await readAllDocState(storage);
  const docOwner = ensureOwnerDocBucket(docState, ownerId);

  for (const docJob of Object.values(docOwner.documents)) {
    const canRetry =
      docJob.status === 'pending' ||
      docJob.status === 'waiting_for_profile' ||
      docJob.status === 'metadata_pending' ||
      (docJob.status === 'failed' && docJob.attempts < MAX_DOCUMENT_SYNC_ATTEMPTS);

    if (
      !canRetry ||
      (docJob.nextRetryAt !== null && docJob.nextRetryAt > nowFn())
    ) {
      continue;
    }

    const cloudBusinessId = await resolveCloudBusinessId(
      client,
      ownerId,
      docJob.localProfileId,
      deps.profileSyncStorage
    );
    if (!cloudBusinessId) {
      docJob.status = 'waiting_for_profile';
      docJob.updatedAt = new Date(nowFn()).toISOString();
      await writeAllDocState(storage, docState);
      continue;
    }

    const latestRegState = await readAllDocState(storage);
    const cloudRegistrationId =
      ensureOwnerDocBucket(latestRegState, ownerId).registrations[
        docJob.localProfileId
      ]?.cloudRegistrationId ?? null;

    const outcome = await processSingleDocumentJob(
      client,
      ownerId,
      docJob,
      cloudBusinessId,
      cloudRegistrationId,
      storage,
      deps
    );
    if (outcome === 'synced') {
      documentsSynced += 1;
    } else {
      failed += 1;
    }
  }

  return { registrationsSynced, documentsSynced, failed };
}

export async function processPendingDocumentSync(
  deps: DocumentSyncDependencies = {}
): Promise<DocumentSyncProcessResult> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevDocumentSyncEnabled();
  if (!enabled) {
    return {
      registrationsSynced: 0,
      documentsSynced: 0,
      failed: 0,
      skippedReason: 'disabled',
    };
  }

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return {
      registrationsSynced: 0,
      documentsSynced: 0,
      failed: 0,
      skippedReason: 'unconfigured',
    };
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
    return {
      registrationsSynced: 0,
      documentsSynced: 0,
      failed: 0,
      skippedReason: 'no_session',
    };
  }

  const existingInFlight = inFlightDocSyncByOwner.get(ownerId);
  if (existingInFlight) {
    return existingInFlight;
  }

  const promise = runDocProcessForOwner(ownerId, client, deps).finally(() => {
    inFlightDocSyncByOwner.delete(ownerId);
  });
  inFlightDocSyncByOwner.set(ownerId, promise);
  return promise;
}

export async function enqueueAndFlushRegistrationSync(
  record: RegistrationRecord,
  deps: DocumentSyncDependencies = {}
): Promise<DocumentSyncProcessResult> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevDocumentSyncEnabled();
  if (!enabled) {
    return {
      registrationsSynced: 0,
      documentsSynced: 0,
      failed: 0,
      skippedReason: 'disabled',
    };
  }
  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return {
      registrationsSynced: 0,
      documentsSynced: 0,
      failed: 0,
      skippedReason: 'unconfigured',
    };
  }

  let ownerId: string | null = null;
  try {
    const { data } = await client.auth.getSession();
    ownerId = data.session?.user?.id ?? null;
  } catch {
    ownerId = null;
  }
  if (!ownerId) {
    return {
      registrationsSynced: 0,
      documentsSynced: 0,
      failed: 0,
      skippedReason: 'no_session',
    };
  }

  await enqueueRegistrationSync(ownerId, record, deps);
  return processPendingDocumentSync({ ...deps, client });
}

export async function enqueueAndFlushDocumentUpload(
  doc: StoredDocumentMeta,
  deps: DocumentSyncDependencies = {}
): Promise<DocumentSyncProcessResult> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevDocumentSyncEnabled();
  if (!enabled) {
    return {
      registrationsSynced: 0,
      documentsSynced: 0,
      failed: 0,
      skippedReason: 'disabled',
    };
  }
  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return {
      registrationsSynced: 0,
      documentsSynced: 0,
      failed: 0,
      skippedReason: 'unconfigured',
    };
  }

  let ownerId: string | null = null;
  try {
    const { data } = await client.auth.getSession();
    ownerId = data.session?.user?.id ?? null;
  } catch {
    ownerId = null;
  }
  if (!ownerId) {
    return {
      registrationsSynced: 0,
      documentsSynced: 0,
      failed: 0,
      skippedReason: 'no_session',
    };
  }

  await enqueueDocumentUpload(ownerId, doc, deps);
  return processPendingDocumentSync({ ...deps, client });
}

let docSyncAppStateSub: ReturnType<typeof AppState.addEventListener> | null = null;

export function registerDocumentSyncAppStateListener(): () => void {
  if (docSyncAppStateSub || Platform.OS === 'web') {
    return cleanupDocumentSyncAppStateListener;
  }
  docSyncAppStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active' && isDevDocumentSyncEnabled()) {
      void processPendingDocumentSync().catch(() => {});
    }
  });
  return cleanupDocumentSyncAppStateListener;
}

export function cleanupDocumentSyncAppStateListener(): void {
  if (docSyncAppStateSub) {
    docSyncAppStateSub.remove();
    docSyncAppStateSub = null;
  }
}

export function resetDocumentSyncForTests(): void {
  cleanupDocumentSyncAppStateListener();
  inFlightDocSyncByOwner.clear();
}
