import assert from 'node:assert/strict';
import crypto from 'node:crypto';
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
  if (request === 'expo-file-system') {
    return { File: class MockFile { exists = false; } };
  }
  if (request === 'expo-crypto') {
    return {
      CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
      randomUUID: () => '99999999-9999-4999-8999-999999999999',
      digest: async (_alg, bytes) => crypto.createHash('sha256').update(bytes).digest(),
    };
  }
  if (request === 'react-native-url-polyfill/auto') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const { isDevEvidenceSyncEnabled } = require('../../.tmp-test/config/environment.js');
const {
  resetAssessmentCloudCacheForTests,
  resolveOrCreateCloudAssessment,
} = require('../../.tmp-test/lib/supabase/assessmentCloudRepository.js');
const {
  enqueueAndFlushCapturedPhotoEvidence,
  enqueueCapturedPhotoEvidence,
  enqueueNonCapturedRequirementEvidence,
  getOwnerEvidenceSyncState,
  mapRequirementStatusToDbResponse,
  normalizeEvidenceCoordinates,
  processPendingEvidenceSync,
  resetEvidenceSyncForTests,
  resolveEvidencePreviewUri,
} = require('../../.tmp-test/lib/supabase/evidenceSync.js');
const {
  computeHaversineDistanceMeters,
  evaluateBusinessLocationContext,
  isValidGpsCoordinatePair,
} = require('../../.tmp-test/utils/locationHelpers.js');
const { PROFILE_SYNC_STATE_KEY } = require('../../.tmp-test/storage/keys.js');

const UID_A = 'aaaaaaaa-1111-4111-8111-111111111111';
const UID_B = 'bbbbbbbb-2222-4222-8222-222222222222';
const BIZ_A = 'cccccccc-3333-4333-8333-333333333333';
const PROF_A = 'dddddddd-4444-4444-8444-444444444444';
const ASSESS_A = 'eeeeeeee-5555-4555-8555-555555555555';
const FILE_UUID = 'ffffffff-6666-4666-8666-666666666666';

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => {
      map.set(k, v);
    },
  };
}

const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]).buffer;
const NON_JPEG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).buffer;

function makeSamplePhoto(overrides = {}) {
  return {
    id: 'photo_1',
    profileId: 'ft_local_1',
    businessId: 'ft_local_1',
    assessmentId: 'assess_1',
    requirementId: 'SHOP_EXTERIOR',
    category: 'SHOP_EXTERIOR',
    localFileReference: 'file:///evidence/ev_1.jpg',
    thumbnailReference: 'file:///evidence/thumb_1.jpg',
    captureSource: 'live_camera',
    capturedAtUtc: '2026-12-01T10:00:00.000Z',
    locationCapturedAtUtc: '2026-12-01T09:59:55.000Z',
    latitude: 18.5204,
    longitude: 73.8567,
    accuracyMeters: 12,
    locationStatus: 'captured',
    locationPrecision: 'precise',
    locationAccuracyTier: 'good',
    isStaleLocation: false,
    width: 1280,
    height: 960,
    fileSize: 8,
    mimeType: 'image/jpeg',
    sha256: '',
    evidenceStatus: 'SAVED_LOCALLY',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    schemaVersion: 1,
    ...overrides,
  };
}

test('isDevEvidenceSyncEnabled stays disabled by default and in release builds', () => {
  assert.equal(isDevEvidenceSyncEnabled({ isDev: true, flagValue: 'false' }), false);
  assert.equal(isDevEvidenceSyncEnabled({ isDev: true, flagValue: undefined }), false);
  assert.equal(isDevEvidenceSyncEnabled({ isDev: false, flagValue: 'true' }), false);
  assert.equal(isDevEvidenceSyncEnabled({ isDev: true, flagValue: 'true' }), true);
});

test('GPS coordinate validation, 0,0 rejection, and business location context work safely', () => {
  assert.equal(isValidGpsCoordinatePair(0, 0), false);
  assert.equal(isValidGpsCoordinatePair(95, 73), false);
  assert.equal(isValidGpsCoordinatePair(18.5204, 73.8567), true);
  assert.deepEqual(normalizeEvidenceCoordinates(0, 0, 10), {
    latitude: null,
    longitude: null,
    accuracyMeters: null,
  });

  const dist = computeHaversineDistanceMeters(18.5204, 73.8567, 18.5214, 73.8567);
  assert.ok(dist > 90 && dist < 130);

  const fixedCtx = evaluateBusinessLocationContext({
    captureLatitude: 18.5204,
    captureLongitude: 73.8567,
    businessLatitude: 18.5214,
    businessLongitude: 73.8567,
    establishmentType: 'permanent_shop',
  });
  assert.equal(fixedCtx.withinConfiguredRange, true);
  assert.equal(fixedCtx.note, 'fixed_within_range');

  const mobileCtx = evaluateBusinessLocationContext({
    captureLatitude: 18.5204,
    captureLongitude: 73.8567,
    businessLatitude: 19.076,
    businessLongitude: 72.8777,
    establishmentType: 'mobile_cart',
  });
  assert.equal(mobileCtx.isMobileVendor, true);
  assert.equal(mobileCtx.withinConfiguredRange, null);
  assert.equal(mobileCtx.note, 'mobile_vendor_exempt');
});

test('resolveOrCreateCloudAssessment creates once, reuses durable UUID, and deduplicates concurrent calls', async () => {
  resetAssessmentCloudCacheForTests();
  const storage = makeMemoryStorage();
  const assessments = [];
  let insertCalls = 0;

  const client = {
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: assessments[0] ?? null, error: null }),
            }),
            neq: () => ({
              maybeSingle: async () => ({ data: assessments[0] ?? null, error: null }),
            }),
          }),
        }),
      }),
      insert: (payload) => {
        insertCalls += 1;
        const row = { id: ASSESS_A, ...payload };
        assessments.push(row);
        return { select: () => ({ single: async () => ({ data: { id: row.id, state: row.state }, error: null }) }) };
      },
    }),
  };

  const [id1, id2] = await Promise.all([
    resolveOrCreateCloudAssessment(client, UID_A, BIZ_A, 'assess_1', {}, { storage }),
    resolveOrCreateCloudAssessment(client, UID_A, BIZ_A, 'assess_1', {}, { storage }),
  ]);
  assert.equal(id1, ASSESS_A);
  assert.equal(id2, ASSESS_A);
  assert.equal(insertCalls, 1);

  const id3 = await resolveOrCreateCloudAssessment(client, UID_A, BIZ_A, 'assess_1', {}, { storage });
  assert.equal(id3, ASSESS_A);
  assert.equal(insertCalls, 1);
});

test('uploads JPEG to premises-evidence, computes SHA-256, handles metadata retry and non-captured responses', async () => {
  resetEvidenceSyncForTests();
  resetAssessmentCloudCacheForTests();

  const evStorage = makeMemoryStorage();
  const assessStorage = makeMemoryStorage();
  const profileSyncStorage = makeMemoryStorage({
    [PROFILE_SYNC_STATE_KEY]: JSON.stringify({
      [UID_A]: { cloudIds: { ft_local_1: { cloudProfileId: PROF_A, cloudBusinessId: BIZ_A } }, queue: {} },
    }),
  });

  const uploaded = [];
  const evidenceRows = [];
  let failMetaOnce = true;

  const mockClient = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: UID_A } } }, error: null }),
    },
    rpc: async () => ({ data: null, error: null }),
    storage: {
      from: (bucket) => ({
        upload: async (path, buf, opts) => {
          uploaded.push({ bucket, path, size: buf.byteLength, contentType: opts.contentType });
          return { data: { path }, error: null };
        },
      }),
    },
    from: (table) => {
      if (table === 'ft_assessments') {
        return {
          select: () => ({
            eq: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: ASSESS_A, state: 'draft' }, error: null }) }) }) }),
          }),
        };
      }
      assert.equal(table, 'ft_evidence');
      return {
        insert: (payload) => ({
          select: () => ({
            single: async () => {
              if (failMetaOnce && payload.response === 'captured') {
                failMetaOnce = false;
                return { data: null, error: { message: 'Network timeout' } };
              }
              const row = { id: `ev-cloud-${evidenceRows.length + 1}`, ...payload };
              evidenceRows.push(row);
              return { data: { id: row.id }, error: null };
            },
          }),
        }),
      };
    },
  };

  let now = 1_000_000;
  // 1. Upload succeeds, metadata fails -> metadata_pending
  await enqueueAndFlushCapturedPhotoEvidence(
    makeSamplePhoto(),
    { establishmentType: 'permanent_shop' },
    {
      isEnabled: () => true,
      client: mockClient,
      storage: evStorage,
      profileSyncStorage,
      assessmentStorage: assessStorage,
      now: () => now,
      generateUuid: () => FILE_UUID,
      readFileArrayBuffer: async () => JPEG_BYTES,
      computeSha256Hex: async (buf) => crypto.createHash('sha256').update(new Uint8Array(buf)).digest('hex'),
    }
  );
  assert.equal(uploaded.length, 1);
  assert.equal(uploaded[0].bucket, 'premises-evidence');
  assert.equal(uploaded[0].path, `${UID_A}/${BIZ_A}/${ASSESS_A}/${FILE_UUID}.jpg`);
  let stA = await getOwnerEvidenceSyncState(UID_A, { storage: evStorage });
  assert.equal(stA.jobs.photo_1.status, 'metadata_pending');

  // 2. Retry retries metadata ONLY without re-uploading!
  now += 10_000;
  await processPendingEvidenceSync({
    isEnabled: () => true,
    client: mockClient,
    storage: evStorage,
    profileSyncStorage,
    assessmentStorage: assessStorage,
    now: () => now,
  });
  assert.equal(uploaded.length, 1);
  assert.equal(evidenceRows.length, 1);
  assert.match(evidenceRows[0].sha256, /^[a-f0-9]{64}$/);
  stA = await getOwnerEvidenceSyncState(UID_A, { storage: evStorage });
  assert.equal(stA.jobs.photo_1.status, 'synced');

  // 3. Non-captured response (facility_unavailable) keeps bucket & object_path null
  assert.equal(mapRequirementStatusToDbResponse('facility_unavailable'), 'unavailable');
  await enqueueNonCapturedRequirementEvidence(
    UID_A,
    {
      localProfileId: 'ft_local_1',
      localAssessmentId: 'assess_1',
      requirementId: 'REFRIGERATOR',
      status: 'facility_unavailable',
      reasonText: 'No refrigerator used',
    },
    { storage: evStorage, now: () => now }
  );
  await processPendingEvidenceSync({
    isEnabled: () => true,
    client: mockClient,
    storage: evStorage,
    profileSyncStorage,
    assessmentStorage: assessStorage,
    now: () => now,
  });
  assert.equal(evidenceRows.length, 2);
  assert.equal(evidenceRows[1].response, 'unavailable');
  assert.equal(evidenceRows[1].bucket, null);
  assert.equal(evidenceRows[1].object_path, null);
});

test('rejects corrupted JPEG, handles replacement/outdated protection, account isolation, and signed preview', async () => {
  resetEvidenceSyncForTests();
  const evStorage = makeMemoryStorage();
  const assessStorage = makeMemoryStorage();
  const profileSyncStorage = makeMemoryStorage({
    [PROFILE_SYNC_STATE_KEY]: JSON.stringify({
      [UID_A]: { cloudIds: { ft_local_1: { cloudProfileId: PROF_A, cloudBusinessId: BIZ_A } }, queue: {} },
    }),
  });

  // Replacement supersedes older unsynced photo for same requirement
  await enqueueCapturedPhotoEvidence(UID_A, makeSamplePhoto({ id: 'photo_old' }), {}, { storage: evStorage, generateUuid: () => FILE_UUID });
  await enqueueCapturedPhotoEvidence(UID_A, makeSamplePhoto({ id: 'photo_new' }), {}, { storage: evStorage, generateUuid: () => FILE_UUID });
  let stA = await getOwnerEvidenceSyncState(UID_A, { storage: evStorage });
  assert.equal('photo_old' in stA.jobs, false);
  assert.equal('photo_new' in stA.jobs, true);

  // Account isolation: User B cannot process User A's jobs
  const resB = await processPendingEvidenceSync({
    isEnabled: () => true,
    client: { auth: { getSession: async () => ({ data: { session: { user: { id: UID_B } } }, error: null }) } },
    storage: evStorage,
  });
  assert.equal(resB.synced, 0);

  // Corrupted non-JPEG bytes fail cleanly
  await enqueueAndFlushCapturedPhotoEvidence(
    makeSamplePhoto({ id: 'photo_bad' }),
    {},
    {
      isEnabled: () => true,
      client: {
        auth: { getSession: async () => ({ data: { session: { user: { id: UID_A } } }, error: null }) },
        from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: ASSESS_A, state: 'draft' }, error: null }) }) }) }) }) }),
      },
      storage: evStorage,
      profileSyncStorage,
      assessmentStorage: assessStorage,
      generateUuid: () => FILE_UUID,
      readFileArrayBuffer: async () => NON_JPEG_BYTES,
    }
  );
  stA = await getOwnerEvidenceSyncState(UID_A, { storage: evStorage });
  assert.equal(stA.jobs.photo_bad.status, 'failed');
  assert.equal(stA.jobs.photo_bad.lastErrorCode, 'corrupted_jpeg');

  // Signed preview
  const localPreview = await resolveEvidencePreviewUri(makeSamplePhoto(), { localFileExists: () => true });
  assert.equal(localPreview.source, 'local');
});
