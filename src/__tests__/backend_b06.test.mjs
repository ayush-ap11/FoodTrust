import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return {
      Platform: { OS: 'android' },
      AppState: { addEventListener: () => ({ remove: () => {} }) },
    };
  }
  if (request === '@react-native-async-storage/async-storage') {
    return {
      default: {
        getItem: async () => null,
        setItem: async () => {},
        removeItem: async () => {},
      },
    };
  }
  if (request === 'react-native-url-polyfill/auto') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const { isDevProfileSyncEnabled } = require('../../.tmp-test/config/environment.js');
const {
  mapCategoriesToFtCategories,
  mapFoodsToFtFoods,
  mapOperatingHoursToFtHours,
  mapProfileToFtBusiness,
  mapProfileToFtProfile,
} = require('../../.tmp-test/lib/supabase/profileMapper.js');
const { syncProfileToCloud } = require('../../.tmp-test/lib/supabase/profileSyncRepository.js');
const {
  computeProfileSyncBackoffMs,
  enqueueAndFlushProfileSync,
  enqueueProfileSync,
  getCloudProfileIds,
  getOwnerProfileSyncState,
  processPendingProfileSync,
  resetProfileSyncForTests,
} = require('../../.tmp-test/lib/supabase/profileSyncQueue.js');
const { PROFILE_SYNC_STATE_KEY } = require('../../.tmp-test/storage/keys.js');

function createSampleProfile(overrides = {}) {
  return {
    schemaVersion: 2,
    id: 'ft_1700000000000',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:05:00.000Z',
    isCompleted: true,
    owner: {
      fullName: 'Asha Patil',
      mobileNumber: '9000000000',
      email: 'asha@example.com',
      preferredLanguage: 'mr',
      isAdultConfirmed: true,
      role: 'owner',
      experience: '3_5',
      foodSafetyTraining: 'yes',
      fostacCertified: 'no',
    },
    business: {
      businessName: 'Shree Ganesh Snacks',
      establishmentYear: '2018',
      establishmentType: 'permanent_shop',
      foodHandlersCount: '4',
      avgDailyCustomers: '120',
      prepLocation: 'at_shop',
      operatingHours: {
        scheduleMode: 'same_every_day',
        is24Hours: false,
        openTime: { hour: 8, minute: 30, period: 'AM' },
        closeTime: { hour: 10, minute: 15, period: 'PM' },
        dailySchedules: {
          mon: { isOpen: true, is24Hours: false, openTime: { hour: 8, minute: 30, period: 'AM' }, closeTime: { hour: 10, minute: 15, period: 'PM' } },
          tue: { isOpen: true, is24Hours: false, openTime: { hour: 8, minute: 30, period: 'AM' }, closeTime: { hour: 10, minute: 15, period: 'PM' } },
          wed: { isOpen: true, is24Hours: false, openTime: { hour: 8, minute: 30, period: 'AM' }, closeTime: { hour: 10, minute: 15, period: 'PM' } },
          thu: { isOpen: true, is24Hours: false, openTime: { hour: 8, minute: 30, period: 'AM' }, closeTime: { hour: 10, minute: 15, period: 'PM' } },
          fri: { isOpen: true, is24Hours: false, openTime: { hour: 8, minute: 30, period: 'AM' }, closeTime: { hour: 10, minute: 15, period: 'PM' } },
          sat: { isOpen: true, is24Hours: false, openTime: { hour: 8, minute: 30, period: 'AM' }, closeTime: { hour: 10, minute: 15, period: 'PM' } },
          sun: { isOpen: false, is24Hours: false, openTime: { hour: 8, minute: 30, period: 'AM' }, closeTime: { hour: 10, minute: 15, period: 'PM' } },
        },
      },
      workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
      needsScheduleConfirmation: false,
      serviceTypes: ['dine_in', 'takeaway'],
    },
    categories: {
      primaryCategory: 'vada_pav_snacks',
      secondaryCategories: ['tea_coffee_stall', 'other'],
      otherCategoryDescription: 'Evening chaat',
    },
    foodDetails: {
      dietaryCategory: 'veg',
      foodTypes: ['fried_food', 'beverages'],
      customFoodItems: ['Misal Pav', 'Poha'],
      practices: { preparesOnSite: true, usesFryingOil: true },
    },
    address: {
      shopOrStallNumber: 'Shop 4',
      streetOrLocality: 'MG Road',
      landmark: 'Near Bus Stand',
      cityOrVillage: 'Pune',
      district: 'Pune',
      stateOrUt: 'Maharashtra',
      pinCode: '411001',
    },
    ...overrides,
  };
}

function createMemoryStorage() {
  const map = new Map();
  return {
    map,
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => {
      map.set(k, v);
    },
  };
}

test('isDevProfileSyncEnabled is disabled by default and in release builds', () => {
  assert.equal(isDevProfileSyncEnabled({ isDev: true, flagValue: 'false' }), false);
  assert.equal(isDevProfileSyncEnabled({ isDev: true, flagValue: undefined }), false);
  assert.equal(isDevProfileSyncEnabled({ isDev: false, flagValue: 'true' }), false);
  assert.equal(isDevProfileSyncEnabled({ isDev: true, flagValue: 'true' }), true);
});

test('mappers map profile, business, categories, foods, and operating hours accurately', () => {
  const profile = createSampleProfile();
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cloudProfileId = '22222222-2222-4222-8222-222222222222';

  const mappedProfile = mapProfileToFtProfile(ownerId, profile);
  assert.equal(mappedProfile.insertPayload.owner_id, ownerId);
  assert.equal(mappedProfile.insertPayload.local_id, profile.id);
  assert.equal(mappedProfile.updatePayload.locale, 'mr');
  assert.equal('owner_id' in mappedProfile.updatePayload, false);
  assert.equal('local_id' in mappedProfile.updatePayload, false);

  const mappedBiz = mapProfileToFtBusiness(ownerId, cloudProfileId, profile);
  assert.equal(mappedBiz.insertPayload.profile_id, cloudProfileId);
  assert.deepEqual(mappedBiz.updatePayload.customer_volume, { exact: 120 });
  assert.equal(mappedBiz.updatePayload.pin, '411001');
  assert.equal('profile_id' in mappedBiz.updatePayload, false);
  assert.equal('owner_id' in mappedBiz.updatePayload, false);

  const hours = mapOperatingHoursToFtHours(profile);
  assert.equal(hours.length, 7);
  assert.deepEqual(hours[0], { weekday: 1, mode: 'open', opens: '08:30:00', closes: '22:15:00' });
  assert.deepEqual(hours[6], { weekday: 7, mode: 'closed', opens: null, closes: null });

  // Overnight & 24-hour schedules
  const overnightProfile = createSampleProfile({
    business: {
      ...profile.business,
      operatingHours: {
        ...profile.business.operatingHours,
        scheduleMode: 'different_by_day',
        dailySchedules: {
          ...profile.business.operatingHours.dailySchedules,
          mon: { isOpen: true, is24Hours: true, openTime: { hour: 9, minute: 0, period: 'AM' }, closeTime: { hour: 9, minute: 0, period: 'PM' } },
          tue: { isOpen: true, is24Hours: false, openTime: { hour: 8, minute: 0, period: 'PM' }, closeTime: { hour: 2, minute: 0, period: 'AM' } },
        },
      },
    },
  });
  const overnightHours = mapOperatingHoursToFtHours(overnightProfile);
  assert.deepEqual(overnightHours[0], { weekday: 1, mode: 'all_day', opens: null, closes: null });
  assert.deepEqual(overnightHours[1], { weekday: 2, mode: 'open', opens: '20:00:00', closes: '02:00:00' });

  const cats = mapCategoriesToFtCategories(profile);
  assert.deepEqual(cats, [
    { category_id: 'vada_pav_snacks', is_primary: true, custom_label: null },
    { category_id: 'tea_coffee_stall', is_primary: false, custom_label: null },
    { category_id: 'other', is_primary: false, custom_label: 'Evening chaat' },
  ]);

  const foods = mapFoodsToFtFoods(profile);
  assert.deepEqual(foods, [
    { food_id: 'fried_food', custom_label: '' },
    { food_id: 'beverages', custom_label: '' },
    { food_id: 'other', custom_label: 'Misal Pav' },
    { food_id: 'other', custom_label: 'Poha' },
  ]);
});

test('syncProfileToCloud avoids blind upserts, prevents duplicates on edit, and handles stale selections', async () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const profile = createSampleProfile();
  const dbState = {
    profiles: [],
    businesses: [],
    hours: [],
    categories: [],
    foods: [],
    rpcCalls: 0,
    rpcAvailable: true,
  };

  function makeMockClient() {
    return {
      rpc: async (fnName, args) => {
        if (fnName === 'ft_sync_business_selections_v1') {
          if (!dbState.rpcAvailable) {
            return { error: { code: 'PGRST202', message: 'Could not find the function' } };
          }
          dbState.rpcCalls += 1;
          dbState.categories = args.p_categories;
          dbState.foods = args.p_foods;
          return { data: null, error: null };
        }
        return { data: null, error: null };
      },
      from: (table) => {
        if (table === 'ft_profiles' || table === 'ft_businesses') {
          const rows = table === 'ft_profiles' ? dbState.profiles : dbState.businesses;
          return {
            select: () => ({
              eq: (_c1, v1) => ({
                eq: (_c2, v2) => ({
                  maybeSingle: async () => {
                    const found = rows.find((r) => r.owner_id === v1 && r.local_id === v2) ?? null;
                    return { data: found ? { id: found.id } : null, error: null };
                  },
                }),
              }),
            }),
            insert: (payload) => {
              assert.equal(typeof payload.owner_id, 'string');
              assert.equal(typeof payload.local_id, 'string');
              const id = table === 'ft_profiles' ? 'cloud-prof-1' : 'cloud-biz-1';
              rows.push({ id, ...payload });
              return {
                select: () => ({
                  single: async () => ({ data: { id }, error: null }),
                }),
              };
            },
            update: (payload) => {
              // Ensure protected ownership/identity columns are NEVER in update payload
              assert.equal('owner_id' in payload, false);
              assert.equal('local_id' in payload, false);
              assert.equal('profile_id' in payload, false);
              return {
                eq: (_c1, idVal) => ({
                  eq: () => ({
                    select: () => ({
                      single: async () => {
                        const row = rows.find((r) => r.id === idVal);
                        Object.assign(row, payload);
                        return { data: { id: idVal }, error: null };
                      },
                    }),
                  }),
                }),
              };
            },
          };
        }

        if (table === 'ft_hours') {
          return {
            select: () => ({
              eq: () => ({
                eq: async () => ({ data: dbState.hours, error: null }),
              }),
            }),
            insert: async (payload) => {
              dbState.hours.push({ id: `hr-${payload.weekday}`, ...payload });
              return { error: null };
            },
            update: (payload) => ({
              eq: (_c, idVal) => ({
                eq: async () => {
                  const row = dbState.hours.find((h) => h.id === idVal);
                  Object.assign(row, payload);
                  return { error: null };
                },
              }),
            }),
          };
        }

        if (table === 'ft_categories' || table === 'ft_foods') {
          const rows = table === 'ft_categories' ? dbState.categories : dbState.foods;
          return {
            select: () => ({
              eq: () => ({
                eq: async () => ({ data: rows, error: null }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      },
    };
  }

  const client = makeMockClient();
  const ids1 = await syncProfileToCloud(client, ownerId, profile);
  assert.deepEqual(ids1, { cloudProfileId: 'cloud-prof-1', cloudBusinessId: 'cloud-biz-1' });
  assert.equal(dbState.profiles.length, 1);
  assert.equal(dbState.businesses.length, 1);
  assert.equal(dbState.hours.length, 7);
  assert.equal(dbState.rpcCalls, 1);

  // Edit & re-submit: updates existing rows without duplicates
  const edited = createSampleProfile({
    business: { ...profile.business, businessName: 'Ganesh Snacks Updated' },
  });
  const ids2 = await syncProfileToCloud(client, ownerId, edited);
  assert.deepEqual(ids2, ids1);
  assert.equal(dbState.profiles.length, 1);
  assert.equal(dbState.businesses.length, 1);
  assert.equal(dbState.businesses[0].name, 'Ganesh Snacks Updated');

  // If RPC is unavailable and a category was removed, stale rows must fail rather than report success
  dbState.rpcAvailable = false;
  const removedCatProfile = createSampleProfile({
    categories: { primaryCategory: 'vada_pav_snacks', secondaryCategories: [], otherCategoryDescription: '' },
  });
  await assert.rejects(
    syncProfileToCloud(client, ownerId, removedCatProfile),
    (err) => err.code === 'stale_selections_require_b06_rpc'
  );
});

test('offline queue persists, retries with backoff, protects concurrent edits, and isolates accounts', async () => {
  resetProfileSyncForTests();
  const storage = createMemoryStorage();
  const ownerA = 'aaaaaaaa-1111-4111-8111-111111111111';
  const ownerB = 'bbbbbbbb-2222-4222-8222-222222222222';
  const profileA = createSampleProfile();

  let currentNow = 1_000_000;
  let activeUid = ownerA;
  const mockClient = {
    auth: {
      getSession: async () => ({
        data: { session: activeUid ? { user: { id: activeUid } } : null },
        error: null,
      }),
    },
  };

  // 1. Offline failure sets status='failed' and schedules bounded backoff
  const failRes = await enqueueAndFlushProfileSync(profileA, {
    isEnabled: () => true,
    client: mockClient,
    storage,
    now: () => currentNow,
    syncFn: async () => {
      throw new Error('Network request failed');
    },
  });
  assert.equal(failRes.failed, 1);
  let stateA = await getOwnerProfileSyncState(ownerA, { storage });
  assert.equal(stateA.queue[profileA.id].status, 'failed');
  assert.equal(stateA.queue[profileA.id].attempts, 1);
  assert.equal(
    stateA.queue[profileA.id].nextRetryAt,
    currentNow + computeProfileSyncBackoffMs(0)
  );

  // 2. Account isolation: User B logging in never uploads User A's pending job
  activeUid = ownerB;
  let syncCalledForB = false;
  const resB = await processPendingProfileSync({
    isEnabled: () => true,
    client: mockClient,
    storage,
    now: () => currentNow + 10_000,
    syncFn: async () => {
      syncCalledForB = true;
      return { cloudProfileId: 'pB', cloudBusinessId: 'bB' };
    },
  });
  assert.equal(syncCalledForB, false);
  assert.equal(resB.processed, 0);

  // 3. Account A resumes after backoff: concurrent edit during flight keeps status='pending' for follow-up
  activeUid = ownerA;
  currentNow += 10_000;
  let pass = 0;
  await processPendingProfileSync({
    isEnabled: () => true,
    client: mockClient,
    storage,
    now: () => currentNow,
    syncFn: async (_c, _o, snap) => {
      pass += 1;
      if (pass === 1) {
        // Simulate newer local edit arriving mid-flight
        const newer = { ...snap, updatedAt: '2026-12-01T10:10:00.000Z' };
        await enqueueProfileSync(ownerA, newer, { storage, now: () => currentNow });
      }
      return { cloudProfileId: 'cloud-prof-a', cloudBusinessId: 'cloud-biz-a' };
    },
  });

  stateA = await getOwnerProfileSyncState(ownerA, { storage });
  assert.equal(pass, 2);
  assert.equal(stateA.queue[profileA.id].status, 'synced');
  assert.deepEqual(await getCloudProfileIds(ownerA, profileA.id, { storage }), {
    cloudProfileId: 'cloud-prof-a',
    cloudBusinessId: 'cloud-biz-a',
  });

  // 4. Verify persisted JSON exists under PROFILE_SYNC_STATE_KEY
  assert.ok(storage.map.has(PROFILE_SYNC_STATE_KEY));
});
