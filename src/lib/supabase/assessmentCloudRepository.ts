import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ASSESSMENT_CLOUD_MAPPING_KEY } from '../../storage/keys';
import type { ProfileSyncStorageAdapter } from './profileSyncQueue';
import { classifySyncError, ProfileSyncError } from './profileSyncRepository';
import { isCanonicalLowercaseUuid } from './storage';

export interface CloudAssessmentMapping {
  ownerId: string;
  cloudBusinessId: string;
  localAssessmentId: string;
  cloudAssessmentId: string;
  state: string;
  updatedAt: string;
}

export type AllAssessmentMappings = Record<string, Record<string, CloudAssessmentMapping>>;

export interface ResolveAssessmentOptions {
  questionnaireVersion?: string;
  state?: string;
  premisesStatus?: string;
  premisesLastStep?: string;
  startedAt?: string;
}

export interface AssessmentCloudDependencies {
  storage?: ProfileSyncStorageAdapter;
  now?: () => number;
}

const defaultStorage: ProfileSyncStorageAdapter = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
};

async function readMappings(
  storage: ProfileSyncStorageAdapter
): Promise<AllAssessmentMappings> {
  try {
    const raw = await storage.getItem(ASSESSMENT_CLOUD_MAPPING_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AllAssessmentMappings) : {};
  } catch {
    return {};
  }
}

async function writeMappings(
  storage: ProfileSyncStorageAdapter,
  all: AllAssessmentMappings
): Promise<void> {
  await storage.setItem(ASSESSMENT_CLOUD_MAPPING_KEY, JSON.stringify(all));
}

const inFlightAssessments = new Map<string, Promise<string>>();

export async function getCachedCloudAssessmentId(
  ownerId: string,
  localAssessmentId: string,
  deps: Pick<AssessmentCloudDependencies, 'storage'> = {}
): Promise<string | null> {
  const storage = deps.storage ?? defaultStorage;
  const all = await readMappings(storage);
  const entry = all[ownerId]?.[localAssessmentId];
  if (
    entry &&
    entry.cloudAssessmentId &&
    isCanonicalLowercaseUuid(entry.cloudAssessmentId)
  ) {
    return entry.cloudAssessmentId;
  }
  return null;
}

/**
 * Shared durable assessment repository for B08 (premises evidence) and B09 (questionnaire).
 * Resolves or creates a single cloud `ft_assessments` UUID per `(ownerId, cloudBusinessId, localAssessmentId)`,
 * deduplicating concurrent requests and never reusing a completed historical assessment for a new cycle.
 */
export async function resolveOrCreateCloudAssessment(
  client: SupabaseClient,
  ownerId: string,
  cloudBusinessId: string,
  localAssessmentId: string,
  options: ResolveAssessmentOptions = {},
  deps: AssessmentCloudDependencies = {}
): Promise<string> {
  const inflightKey = `${ownerId}:${cloudBusinessId}:${localAssessmentId}`;
  const existingPromise = inFlightAssessments.get(inflightKey);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = (async () => {
    const storage = deps.storage ?? defaultStorage;
    const nowMs = deps.now ? deps.now() : Date.now();
    const all = await readMappings(storage);
    const cached = all[ownerId]?.[localAssessmentId];
    if (
      cached &&
      cached.cloudBusinessId === cloudBusinessId &&
      isCanonicalLowercaseUuid(cached.cloudAssessmentId)
    ) {
      return cached.cloudAssessmentId;
    }

    // Check existing row in ft_assessments by exact local_id first
    const existing = await client
      .from('ft_assessments')
      .select('id, state')
      .eq('owner_id', ownerId)
      .eq('business_id', cloudBusinessId)
      .eq('local_id', localAssessmentId)
      .maybeSingle();

    if (existing.error) {
      throw new ProfileSyncError(
        classifySyncError(existing.error),
        'Failed to query cloud assessment.'
      );
    }

    let cloudAssessmentId: string | null =
      existing.data && typeof existing.data.id === 'string' ? existing.data.id : null;
    let resolvedState =
      existing.data && typeof existing.data.state === 'string'
        ? existing.data.state
        : options.state ?? 'draft';

    // If no exact local_id match, reuse any active (non-completed) assessment for this business
    // so premises photos (assess_*) and questionnaire (hyg_*) share the same cycle UUID.
    if (!cloudAssessmentId) {
      const activeExisting = await client
        .from('ft_assessments')
        .select('id, state')
        .eq('owner_id', ownerId)
        .eq('business_id', cloudBusinessId)
        .neq('state', 'completed')
        .maybeSingle();

      if (!activeExisting.error && activeExisting.data && typeof activeExisting.data.id === 'string') {
        cloudAssessmentId = activeExisting.data.id;
        resolvedState = String(activeExisting.data.state ?? resolvedState);
      }
    }

    if (!cloudAssessmentId) {
      const inserted = await client
        .from('ft_assessments')
        .insert({
          owner_id: ownerId,
          business_id: cloudBusinessId,
          local_id: localAssessmentId,
          premises_local_id: localAssessmentId,
          questionnaire_version: options.questionnaireVersion ?? '1',
          state: options.state ?? 'draft',
          premises_status: options.premisesStatus ?? 'IN_PROGRESS',
          premises_last_step: options.premisesLastStep ?? 'premises-introduction',
          started_at: options.startedAt ?? new Date(nowMs).toISOString(),
        })
        .select('id, state')
        .single();

      if (inserted.error) {
        if (String((inserted.error as { code?: unknown }).code ?? '') === '23505') {
          const retryQuery = await client
            .from('ft_assessments')
            .select('id, state')
            .eq('owner_id', ownerId)
            .eq('business_id', cloudBusinessId)
            .eq('local_id', localAssessmentId)
            .single();
          if (retryQuery.error || !retryQuery.data?.id) {
            throw new ProfileSyncError(
              classifySyncError(retryQuery.error),
              'Failed to resolve concurrent cloud assessment.'
            );
          }
          cloudAssessmentId = String(retryQuery.data.id);
          resolvedState = String(retryQuery.data.state ?? resolvedState);
        } else {
          throw new ProfileSyncError(
            classifySyncError(inserted.error),
            'Failed to create cloud assessment.'
          );
        }
      } else if (inserted.data?.id) {
        cloudAssessmentId = String(inserted.data.id);
        resolvedState = String(inserted.data.state ?? resolvedState);
      }
    }

    if (!cloudAssessmentId) {
      throw new ProfileSyncError('unknown', 'Failed to obtain cloud assessment UUID.');
    }

    const latestAll = await readMappings(storage);
    if (!latestAll[ownerId]) latestAll[ownerId] = {};
    latestAll[ownerId][localAssessmentId] = {
      ownerId,
      cloudBusinessId,
      localAssessmentId,
      cloudAssessmentId,
      state: resolvedState,
      updatedAt: new Date(nowMs).toISOString(),
    };
    await writeMappings(storage, latestAll);

    return cloudAssessmentId;
  })().finally(() => {
    inFlightAssessments.delete(inflightKey);
  });

  inFlightAssessments.set(inflightKey, promise);
  return promise;
}

export function resetAssessmentCloudCacheForTests(): void {
  inFlightAssessments.clear();
}
