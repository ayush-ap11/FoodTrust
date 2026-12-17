import type { SupabaseClient } from '@supabase/supabase-js';
import type { FoodTrustProfile } from '../../types/profile';
import {
  mapCategoriesToFtCategories,
  mapFoodsToFtFoods,
  mapOperatingHoursToFtHours,
  mapProfileToFtBusiness,
  mapProfileToFtProfile,
} from './profileMapper';

export interface CloudProfileIds {
  cloudProfileId: string;
  cloudBusinessId: string;
}

export type ProfileSyncErrorCode =
  | 'unconfigured'
  | 'auth_required'
  | 'rls_denied'
  | 'stale_selections_require_b06_rpc'
  | 'timeout'
  | 'offline_or_unreachable'
  | 'unknown';

export class ProfileSyncError extends Error {
  public readonly code: ProfileSyncErrorCode;

  public constructor(code: ProfileSyncErrorCode, message: string) {
    super(message);
    this.name = 'ProfileSyncError';
    this.code = code;
  }
}

export function classifySyncError(error: unknown): ProfileSyncErrorCode {
  if (error instanceof ProfileSyncError) {
    return error.code;
  }
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const msg =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message).toLowerCase()
      : '';

  if (code === '42501' || msg.includes('permission denied') || msg.includes('row-level security')) {
    return 'rls_denied';
  }
  if (msg.includes('jwt') || msg.includes('not authenticated') || msg.includes('authentication required')) {
    return 'auth_required';
  }
  if (msg.includes('timeout') || msg.includes('abort')) {
    return 'timeout';
  }
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('offline')) {
    return 'offline_or_unreachable';
  }
  return 'unknown';
}

function isMissingRpcError(error: unknown): boolean {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const msg =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message).toLowerCase()
      : '';
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

async function syncProfileRow(
  client: SupabaseClient,
  ownerId: string,
  profile: FoodTrustProfile
): Promise<string> {
  const { insertPayload, updatePayload } = mapProfileToFtProfile(ownerId, profile);

  const existing = await client
    .from('ft_profiles')
    .select('id')
    .eq('owner_id', ownerId)
    .eq('local_id', profile.id)
    .maybeSingle();

  if (existing.error) {
    throw new ProfileSyncError(
      classifySyncError(existing.error),
      'Failed to query cloud profile.'
    );
  }

  const existingId =
    existing.data && typeof existing.data.id === 'string' ? existing.data.id : null;

  if (existingId) {
    const updated = await client
      .from('ft_profiles')
      .update(updatePayload)
      .eq('id', existingId)
      .eq('owner_id', ownerId)
      .select('id')
      .single();

    if (updated.error || !updated.data?.id) {
      throw new ProfileSyncError(
        classifySyncError(updated.error),
        'Failed to update cloud profile.'
      );
    }
    return String(updated.data.id);
  }

  const inserted = await client
    .from('ft_profiles')
    .insert(insertPayload)
    .select('id')
    .single();

  if (inserted.error || !inserted.data?.id) {
    throw new ProfileSyncError(
      classifySyncError(inserted.error),
      'Failed to insert cloud profile.'
    );
  }
  return String(inserted.data.id);
}

async function syncBusinessRow(
  client: SupabaseClient,
  ownerId: string,
  cloudProfileId: string,
  profile: FoodTrustProfile
): Promise<string> {
  const { insertPayload, updatePayload } = mapProfileToFtBusiness(
    ownerId,
    cloudProfileId,
    profile
  );

  const existing = await client
    .from('ft_businesses')
    .select('id')
    .eq('owner_id', ownerId)
    .eq('local_id', profile.id)
    .maybeSingle();

  if (existing.error) {
    throw new ProfileSyncError(
      classifySyncError(existing.error),
      'Failed to query cloud business.'
    );
  }

  const existingId =
    existing.data && typeof existing.data.id === 'string' ? existing.data.id : null;

  if (existingId) {
    const updated = await client
      .from('ft_businesses')
      .update(updatePayload)
      .eq('id', existingId)
      .eq('owner_id', ownerId)
      .select('id')
      .single();

    if (updated.error || !updated.data?.id) {
      throw new ProfileSyncError(
        classifySyncError(updated.error),
        'Failed to update cloud business.'
      );
    }
    return String(updated.data.id);
  }

  const inserted = await client
    .from('ft_businesses')
    .insert(insertPayload)
    .select('id')
    .single();

  if (inserted.error || !inserted.data?.id) {
    throw new ProfileSyncError(
      classifySyncError(inserted.error),
      'Failed to insert cloud business.'
    );
  }
  return String(inserted.data.id);
}

async function syncHoursRows(
  client: SupabaseClient,
  ownerId: string,
  cloudBusinessId: string,
  profile: FoodTrustProfile
): Promise<void> {
  const desiredHours = mapOperatingHoursToFtHours(profile);

  const existing = await client
    .from('ft_hours')
    .select('id, weekday')
    .eq('owner_id', ownerId)
    .eq('business_id', cloudBusinessId);

  if (existing.error) {
    throw new ProfileSyncError(
      classifySyncError(existing.error),
      'Failed to query cloud operating hours.'
    );
  }

  const byWeekday = new Map<number, string>();
  for (const row of existing.data ?? []) {
    if (typeof row.weekday === 'number' && typeof row.id === 'string') {
      byWeekday.set(row.weekday, row.id);
    }
  }

  for (const hour of desiredHours) {
    const existingId = byWeekday.get(hour.weekday);
    if (existingId) {
      const updated = await client
        .from('ft_hours')
        .update({
          mode: hour.mode,
          opens: hour.opens,
          closes: hour.closes,
        })
        .eq('id', existingId)
        .eq('owner_id', ownerId);

      if (updated.error) {
        throw new ProfileSyncError(
          classifySyncError(updated.error),
          'Failed to update cloud operating hours.'
        );
      }
    } else {
      const inserted = await client.from('ft_hours').insert({
        owner_id: ownerId,
        business_id: cloudBusinessId,
        weekday: hour.weekday,
        mode: hour.mode,
        opens: hour.opens,
        closes: hour.closes,
      });

      if (inserted.error) {
        throw new ProfileSyncError(
          classifySyncError(inserted.error),
          'Failed to insert cloud operating hours.'
        );
      }
    }
  }
}

async function syncSelectionsFallbackWithoutDelete(
  client: SupabaseClient,
  ownerId: string,
  cloudBusinessId: string,
  profile: FoodTrustProfile
): Promise<void> {
  const desiredCategories = mapCategoriesToFtCategories(profile);
  const desiredFoods = mapFoodsToFtFoods(profile);

  const [existingCatsRes, existingFoodsRes] = await Promise.all([
    client
      .from('ft_categories')
      .select('id, category_id, is_primary')
      .eq('owner_id', ownerId)
      .eq('business_id', cloudBusinessId),
    client
      .from('ft_foods')
      .select('id, food_id, custom_label')
      .eq('owner_id', ownerId)
      .eq('business_id', cloudBusinessId),
  ]);

  if (existingCatsRes.error || existingFoodsRes.error) {
    throw new ProfileSyncError(
      classifySyncError(existingCatsRes.error ?? existingFoodsRes.error),
      'Failed to query cloud selections.'
    );
  }

  const desiredCatIds = new Set(desiredCategories.map((c) => c.category_id));
  const staleCats = (existingCatsRes.data ?? []).filter(
    (row) => !desiredCatIds.has(String(row.category_id))
  );

  const desiredFoodKeys = new Set(
    desiredFoods.map((f) => `${f.food_id}::${f.custom_label}`)
  );
  const staleFoods = (existingFoodsRes.data ?? []).filter(
    (row) => !desiredFoodKeys.has(`${String(row.food_id)}::${String(row.custom_label ?? '')}`)
  );

  if (staleCats.length > 0 || staleFoods.length > 0) {
    throw new ProfileSyncError(
      'stale_selections_require_b06_rpc',
      'Stale categories or food items require the B06 selection sync RPC.'
    );
  }

  // Clear existing primary before promoting a new primary to satisfy ft_one_primary
  const existingCatMap = new Map<string, string>();
  for (const row of existingCatsRes.data ?? []) {
    if (typeof row.category_id === 'string' && typeof row.id === 'string') {
      existingCatMap.set(row.category_id, row.id);
      if (row.is_primary) {
        await client
          .from('ft_categories')
          .update({ is_primary: false })
          .eq('id', row.id)
          .eq('owner_id', ownerId);
      }
    }
  }

  for (const cat of desiredCategories) {
    const existingId = existingCatMap.get(cat.category_id);
    if (existingId) {
      const res = await client
        .from('ft_categories')
        .update({ is_primary: cat.is_primary, custom_label: cat.custom_label })
        .eq('id', existingId)
        .eq('owner_id', ownerId);
      if (res.error) {
        throw new ProfileSyncError(classifySyncError(res.error), 'Failed to update category.');
      }
    } else {
      const res = await client.from('ft_categories').insert({
        owner_id: ownerId,
        business_id: cloudBusinessId,
        category_id: cat.category_id,
        is_primary: cat.is_primary,
        custom_label: cat.custom_label,
      });
      if (res.error) {
        throw new ProfileSyncError(classifySyncError(res.error), 'Failed to insert category.');
      }
    }
  }

  const existingFoodKeys = new Set(
    (existingFoodsRes.data ?? []).map(
      (row) => `${String(row.food_id)}::${String(row.custom_label ?? '')}`
    )
  );
  for (const food of desiredFoods) {
    const key = `${food.food_id}::${food.custom_label}`;
    if (!existingFoodKeys.has(key)) {
      const res = await client.from('ft_foods').insert({
        owner_id: ownerId,
        business_id: cloudBusinessId,
        food_id: food.food_id,
        custom_label: food.custom_label,
      });
      if (res.error) {
        throw new ProfileSyncError(classifySyncError(res.error), 'Failed to insert food item.');
      }
    }
  }
}

async function syncSelections(
  client: SupabaseClient,
  ownerId: string,
  cloudBusinessId: string,
  profile: FoodTrustProfile
): Promise<void> {
  const categories = mapCategoriesToFtCategories(profile);
  const foods = mapFoodsToFtFoods(profile);

  const rpcRes = await client.rpc('ft_sync_business_selections_v1', {
    p_business_id: cloudBusinessId,
    p_categories: categories,
    p_foods: foods,
  });

  if (!rpcRes.error) {
    return;
  }

  if (isMissingRpcError(rpcRes.error)) {
    await syncSelectionsFallbackWithoutDelete(
      client,
      ownerId,
      cloudBusinessId,
      profile
    );
    return;
  }

  throw new ProfileSyncError(
    classifySyncError(rpcRes.error),
    'Failed to synchronize business categories and food items.'
  );
}

/**
 * Synchronizes owner profile, business, operating hours, categories, and foods
 * for the authenticated owner UUID without blind upserts on protected columns.
 */
export async function syncProfileToCloud(
  client: SupabaseClient,
  ownerId: string,
  profile: FoodTrustProfile
): Promise<CloudProfileIds> {
  const cloudProfileId = await syncProfileRow(client, ownerId, profile);
  const cloudBusinessId = await syncBusinessRow(
    client,
    ownerId,
    cloudProfileId,
    profile
  );
  await syncHoursRows(client, ownerId, cloudBusinessId, profile);
  await syncSelections(client, ownerId, cloudBusinessId, profile);
  return { cloudProfileId, cloudBusinessId };
}
