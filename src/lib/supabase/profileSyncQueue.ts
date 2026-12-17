import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import { isDevProfileSyncEnabled } from '../../config/environment';
import { PROFILE_SYNC_STATE_KEY } from '../../storage/keys';
import type { FoodTrustProfile } from '../../types/profile';
import { getSupabaseClient } from './client';
import {
  type CloudProfileIds,
  type ProfileSyncErrorCode,
  classifySyncError,
  syncProfileToCloud,
} from './profileSyncRepository';

export type ProfileSyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

export const MAX_PROFILE_SYNC_ATTEMPTS = 5;
const BASE_BACKOFF_MS = 2_000;
const MAX_BACKOFF_MS = 300_000;

export interface ProfileSyncJob {
  ownerId: string;
  localProfileId: string;
  profileRevisionTs: string;
  profileSnapshot: FoodTrustProfile;
  status: ProfileSyncStatus;
  attempts: number;
  nextRetryAt: number | null;
  lastErrorCode: ProfileSyncErrorCode | null;
  updatedAt: string;
}

export interface OwnerProfileSyncState {
  cloudIds: Record<string, CloudProfileIds>;
  queue: Record<string, ProfileSyncJob>;
}

export type AllProfileSyncState = Record<string, OwnerProfileSyncState>;

export interface ProfileSyncStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

export interface ProfileSyncDependencies {
  client?: SupabaseClient | null;
  isEnabled?: () => boolean;
  storage?: ProfileSyncStorageAdapter;
  now?: () => number;
  syncFn?: (
    client: SupabaseClient,
    ownerId: string,
    profile: FoodTrustProfile
  ) => Promise<CloudProfileIds>;
}

export interface ProfileSyncProcessResult {
  processed: number;
  synced: number;
  failed: number;
  skippedReason?: 'disabled' | 'unconfigured' | 'no_session' | 'backoff';
}

const defaultStorage: ProfileSyncStorageAdapter = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
};

export function computeProfileSyncBackoffMs(attempts: number): number {
  const safeAttempts = Math.max(0, attempts);
  return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** safeAttempts);
}

function logDevSanitized(message: string): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log(message);
  }
}

async function readAllState(
  storage: ProfileSyncStorageAdapter
): Promise<AllProfileSyncState> {
  try {
    const raw = await storage.getItem(PROFILE_SYNC_STATE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as AllProfileSyncState;
  } catch {
    return {};
  }
}

async function writeAllState(
  storage: ProfileSyncStorageAdapter,
  state: AllProfileSyncState
): Promise<void> {
  await storage.setItem(PROFILE_SYNC_STATE_KEY, JSON.stringify(state));
}

function ensureOwnerBucket(
  all: AllProfileSyncState,
  ownerId: string
): OwnerProfileSyncState {
  if (!all[ownerId]) {
    all[ownerId] = { cloudIds: {}, queue: {} };
  }
  return all[ownerId];
}

const inFlightByOwner = new Map<string, Promise<ProfileSyncProcessResult>>();

/**
 * Enqueues or updates a pending profile sync job scoped strictly to `ownerId`.
 * Never blocks local profile saving or navigation.
 */
export async function enqueueProfileSync(
  ownerId: string,
  profile: FoodTrustProfile,
  deps: Pick<ProfileSyncDependencies, 'storage' | 'now'> = {}
): Promise<ProfileSyncJob> {
  const storage = deps.storage ?? defaultStorage;
  const nowMs = deps.now ? deps.now() : Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const all = await readAllState(storage);
  const bucket = ensureOwnerBucket(all, ownerId);

  const job: ProfileSyncJob = {
    ownerId,
    localProfileId: profile.id,
    profileRevisionTs: profile.updatedAt,
    profileSnapshot: JSON.parse(JSON.stringify(profile)) as FoodTrustProfile,
    status: 'pending',
    attempts: 0,
    nextRetryAt: null,
    lastErrorCode: null,
    updatedAt: nowIso,
  };

  bucket.queue[profile.id] = job;
  await writeAllState(storage, all);
  logDevSanitized('[Supabase][B06] Profile sync queued.');
  return job;
}

export async function getOwnerProfileSyncState(
  ownerId: string,
  deps: Pick<ProfileSyncDependencies, 'storage'> = {}
): Promise<OwnerProfileSyncState> {
  const storage = deps.storage ?? defaultStorage;
  const all = await readAllState(storage);
  return all[ownerId] ?? { cloudIds: {}, queue: {} };
}

export async function getCloudProfileIds(
  ownerId: string,
  localProfileId: string,
  deps: Pick<ProfileSyncDependencies, 'storage'> = {}
): Promise<CloudProfileIds | null> {
  const ownerState = await getOwnerProfileSyncState(ownerId, deps);
  return ownerState.cloudIds[localProfileId] ?? null;
}

async function runProcessForOwner(
  ownerId: string,
  client: SupabaseClient,
  deps: ProfileSyncDependencies
): Promise<ProfileSyncProcessResult> {
  const storage = deps.storage ?? defaultStorage;
  const nowFn = deps.now ?? Date.now;
  const syncFn = deps.syncFn ?? syncProfileToCloud;

  let processed = 0;
  let synced = 0;
  let failed = 0;

  // Recover any jobs left in 'syncing' after an unexpected app restart
  const initialAll = await readAllState(storage);
  const initialBucket = ensureOwnerBucket(initialAll, ownerId);
  let recovered = false;
  for (const job of Object.values(initialBucket.queue)) {
    if (job.status === 'syncing') {
      job.status = 'pending';
      recovered = true;
    }
  }
  if (recovered) {
    await writeAllState(storage, initialAll);
  }

  while (true) {
    const all = await readAllState(storage);
    const bucket = ensureOwnerBucket(all, ownerId);
    const nowMs = nowFn();

    const candidate = Object.values(bucket.queue).find(
      (job) =>
        (job.status === 'pending' ||
          (job.status === 'failed' && job.attempts < MAX_PROFILE_SYNC_ATTEMPTS)) &&
        (job.nextRetryAt === null || job.nextRetryAt <= nowMs)
    );

    if (!candidate) {
      break;
    }

    const startedRevisionTs = candidate.profileRevisionTs;
    const snapshotToSync = candidate.profileSnapshot;

    candidate.status = 'syncing';
    candidate.updatedAt = new Date(nowMs).toISOString();
    await writeAllState(storage, all);

    processed += 1;

    try {
      const cloudIds = await syncFn(client, ownerId, snapshotToSync);

      const postAll = await readAllState(storage);
      const postBucket = ensureOwnerBucket(postAll, ownerId);
      postBucket.cloudIds[candidate.localProfileId] = cloudIds;

      const latestJob = postBucket.queue[candidate.localProfileId];
      if (latestJob) {
        if (latestJob.profileRevisionTs !== startedRevisionTs) {
          // A newer local edit arrived while syncing; keep pending for follow-up sync
          latestJob.status = 'pending';
          latestJob.attempts = 0;
          latestJob.nextRetryAt = null;
          latestJob.lastErrorCode = null;
          latestJob.updatedAt = new Date(nowFn()).toISOString();
        } else {
          latestJob.status = 'synced';
          latestJob.attempts = 0;
          latestJob.nextRetryAt = null;
          latestJob.lastErrorCode = null;
          latestJob.updatedAt = new Date(nowFn()).toISOString();
          synced += 1;
          logDevSanitized('[Supabase][B06] Profile sync succeeded.');
        }
      }
      await writeAllState(storage, postAll);
    } catch (error) {
      const errCode = classifySyncError(error);
      const failNow = nowFn();
      const postAll = await readAllState(storage);
      const postBucket = ensureOwnerBucket(postAll, ownerId);
      const latestJob = postBucket.queue[candidate.localProfileId];

      if (latestJob) {
        if (latestJob.profileRevisionTs !== startedRevisionTs) {
          latestJob.status = 'pending';
          latestJob.attempts = 0;
          latestJob.nextRetryAt = null;
          latestJob.lastErrorCode = null;
        } else {
          const nextAttempts = latestJob.attempts + 1;
          latestJob.attempts = nextAttempts;
          latestJob.status = 'failed';
          latestJob.lastErrorCode = errCode;
          latestJob.nextRetryAt =
            nextAttempts < MAX_PROFILE_SYNC_ATTEMPTS
              ? failNow + computeProfileSyncBackoffMs(nextAttempts - 1)
              : null;
        }
        latestJob.updatedAt = new Date(failNow).toISOString();
      }
      await writeAllState(storage, postAll);
      failed += 1;
      logDevSanitized(`[Supabase][B06] Profile sync failed: ${errCode}`);
      break;
    }
  }

  return { processed, synced, failed };
}

/**
 * Processes pending profile sync jobs ONLY for the currently authenticated Supabase user.
 * Deduplicates concurrent runs per ownerId.
 */
export async function processPendingProfileSync(
  deps: ProfileSyncDependencies = {}
): Promise<ProfileSyncProcessResult> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevProfileSyncEnabled();
  if (!enabled) {
    return { processed: 0, synced: 0, failed: 0, skippedReason: 'disabled' };
  }

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return { processed: 0, synced: 0, failed: 0, skippedReason: 'unconfigured' };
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
    return { processed: 0, synced: 0, failed: 0, skippedReason: 'no_session' };
  }

  const existingInFlight = inFlightByOwner.get(ownerId);
  if (existingInFlight) {
    return existingInFlight;
  }

  const runPromise = runProcessForOwner(ownerId, client, deps).finally(() => {
    inFlightByOwner.delete(ownerId);
  });
  inFlightByOwner.set(ownerId, runPromise);
  return runPromise;
}

/**
 * Convenience helper called after local save: enqueues for the active Supabase user
 * (if authenticated and flag enabled) and triggers a non-blocking sync attempt.
 */
export async function enqueueAndFlushProfileSync(
  profile: FoodTrustProfile,
  deps: ProfileSyncDependencies = {}
): Promise<ProfileSyncProcessResult> {
  const enabled = deps.isEnabled ? deps.isEnabled() : isDevProfileSyncEnabled();
  if (!enabled) {
    return { processed: 0, synced: 0, failed: 0, skippedReason: 'disabled' };
  }

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return { processed: 0, synced: 0, failed: 0, skippedReason: 'unconfigured' };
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
    return { processed: 0, synced: 0, failed: 0, skippedReason: 'no_session' };
  }

  await enqueueProfileSync(ownerId, profile, deps);
  return processPendingProfileSync({ ...deps, client });
}

let syncAppStateSubscription: ReturnType<typeof AppState.addEventListener> | null =
  null;

export function registerProfileSyncAppStateListener(): () => void {
  if (syncAppStateSubscription || Platform.OS === 'web') {
    return cleanupProfileSyncAppStateListener;
  }
  syncAppStateSubscription = AppState.addEventListener(
    'change',
    (state: AppStateStatus) => {
      if (state === 'active' && isDevProfileSyncEnabled()) {
        void processPendingProfileSync().catch(() => {});
      }
    }
  );
  return cleanupProfileSyncAppStateListener;
}

export function cleanupProfileSyncAppStateListener(): void {
  if (syncAppStateSubscription) {
    syncAppStateSubscription.remove();
    syncAppStateSubscription = null;
  }
}

export function resetProfileSyncForTests(): void {
  cleanupProfileSyncAppStateListener();
  inFlightByOwner.clear();
}
