import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSupabaseClient } from '../../lib/supabase/client';
import { getActiveSupabaseSessionUid } from '../../lib/supabase/storage';
import type { FoodTrustRatingSnapshot } from './ratingTypes';

const RATING_HISTORY_PREFIX = '@foodtrust/rating_snapshots_v1';

function buildHistoryKey(ownerId: string, businessId: string): string {
  const safeOwner = (ownerId || 'local_owner').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeBiz = (businessId || 'local_business').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${RATING_HISTORY_PREFIX}:${safeOwner}:${safeBiz}`;
}

export async function loadRatingSnapshotHistory(
  ownerId: string,
  businessId: string
): Promise<FoodTrustRatingSnapshot[]> {
  try {
    const raw = await AsyncStorage.getItem(buildHistoryKey(ownerId, businessId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as FoodTrustRatingSnapshot[]).filter(
      (s) => s.ownerId === ownerId && s.businessId === businessId
    );
  } catch {
    return [];
  }
}

export async function loadLatestRatingSnapshot(
  ownerId: string,
  businessId: string
): Promise<FoodTrustRatingSnapshot | null> {
  const history = await loadRatingSnapshotHistory(ownerId, businessId);
  if (history.length === 0) return null;
  return (
    history.find((s) => s.eligibilityStatus !== 'SUPERSEDED') ?? history[0]
  );
}

/**
 * Appends a rating snapshot while preserving historical finalized ratings.
 * Marks older non-superseded snapshots as SUPERSEDED when sourceRevision changes,
 * and deduplicates identical sourceRevisions.
 */
export async function saveRatingSnapshotLocal(
  snapshot: FoodTrustRatingSnapshot
): Promise<FoodTrustRatingSnapshot[]> {
  const history = await loadRatingSnapshotHistory(
    snapshot.ownerId,
    snapshot.businessId
  );

  const existingSame = history.find(
    (s) =>
      s.sourceRevision === snapshot.sourceRevision &&
      s.isOfflineProvisional === snapshot.isOfflineProvisional &&
      s.eligibilityStatus !== 'SUPERSEDED'
  );
  if (existingSame) {
    return history;
  }

  const updatedHistory = history.map((item) => {
    if (item.eligibilityStatus === 'SUPERSEDED' || item.eligibilityStatus === 'REVOKED') {
      return item;
    }
    return {
      ...item,
      eligibilityStatus: 'SUPERSEDED' as const,
      isStale: true,
      certificateReady: false,
    };
  });

  const next = [snapshot, ...updatedHistory].slice(0, 25);
  await AsyncStorage.setItem(
    buildHistoryKey(snapshot.ownerId, snapshot.businessId),
    JSON.stringify(next)
  );
  return next;
}

export async function markRatingSnapshotsStale(
  ownerId: string,
  businessId: string,
  currentSourceRevision: string
): Promise<void> {
  const history = await loadRatingSnapshotHistory(ownerId, businessId);
  if (history.length === 0) return;

  let changed = false;
  const next = history.map((item) => {
    if (
      item.sourceRevision !== currentSourceRevision &&
      !item.isStale &&
      item.eligibilityStatus !== 'SUPERSEDED'
    ) {
      changed = true;
      return { ...item, isStale: true };
    }
    return item;
  });

  if (changed) {
    await AsyncStorage.setItem(
      buildHistoryKey(ownerId, businessId),
      JSON.stringify(next)
    );
  }
}

export async function calculateRatingSupabase(params: {
  businessId: string;
  assessmentId?: string | null;
  examSessionId?: string | null;
}): Promise<FoodTrustRatingSnapshot | null> {
  const client = getSupabaseClient();
  const uid = await getActiveSupabaseSessionUid();
  if (!client || !uid) return null;

  const { data, error } = await client.rpc('ft_calculate_rating_v1', {
    p_business_id: params.businessId,
    p_assessment_id: params.assessmentId ?? null,
    p_exam_session_id: params.examSessionId ?? null,
  });

  if (error || !data) {
    throw new Error(error?.message ?? 'CALCULATE_RATING_FAILED');
  }
  return data as FoodTrustRatingSnapshot;
}

export async function fetchLatestRatingSupabase(params: {
  businessId: string;
}): Promise<FoodTrustRatingSnapshot | null> {
  const client = getSupabaseClient();
  const uid = await getActiveSupabaseSessionUid();
  if (!client || !uid) return null;

  const { data, error } = await client.rpc('ft_get_latest_rating_v1', {
    p_business_id: params.businessId,
  });

  if (error) {
    throw new Error(error?.message ?? 'FETCH_RATING_FAILED');
  }
  return (data as FoodTrustRatingSnapshot | null) ?? null;
}
