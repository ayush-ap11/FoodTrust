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
  if (request === 'expo-file-system') {
    return { File: class MockFile { exists = false; } };
  }
  if (request === 'expo-crypto') {
    return { randomUUID: () => '99999999-9999-4999-8999-999999999999' };
  }
  if (request === 'react-native-url-polyfill/auto') {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const { isDevDocumentSyncEnabled } = require('../../.tmp-test/config/environment.js');
const {
  enqueueAndFlushDocumentUpload,
  enqueueAndFlushRegistrationSync,
  enqueueDocumentUpload,
  getOwnerDocumentSyncState,
  mapDocumentCategoryToBucket,
  processPendingDocumentSync,
  resetDocumentSyncForTests,
} = require('../../.tmp-test/lib/supabase/documentUploadSync.js');
const { resolveDocumentPreviewUri } = require('../../.tmp-test/lib/supabase/documentPreview.js');
const {
  mapRegistrationToFtRegistration,
  syncRegistrationToCloud,
} = require('../../.tmp-test/lib/supabase/registrationSync.js');
const { PROFILE_SYNC_STATE_KEY } = require('../../.tmp-test/storage/keys.js');

const UID_A = 'aaaaaaaa-1111-4111-8111-111111111111';
const UID_B = 'bbbbbbbb-2222-4222-8222-222222222222';
const BIZ_A = 'cccccccc-3333-4333-8333-333333333333';
const PROF_A = 'dddddddd-4444-4444-8444-444444444444';
const FILE_UUID = 'eeeeeeee-5555-4555-8555-555555555555';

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

function makeSampleRegistration(overrides = {}) {
  return {
    schemaVersion: 1,
    profileId: 'ft_local_1',
    businessId: 'ft_local_1',
    registrationType: 'FSSAI_REGISTRATION',
    verificationStatus: 'SAVED_LOCALLY',
    fssai: {
      fssaiNumber: '12345678901234',
      registeredBusinessName: 'Shree Ganesh Snacks',
      registeredPremisesAddress: 'Shop 4, MG Road, Pune',
      licenceCategory: 'FSSAI_REGISTRATION',
      issueDate: '2024-01-15',
      validityType: 'perpetual',
      validityDate: '',
      officialStatus: 'active',
      documentId: 'doc_1',
    },
    streetVendor: {
      covNumber: '',
      issuingAuthority: '',
      localAuthorityName: '',
      townVendingCommittee: '',
      issuingState: '',
      issueDate: '',
      documentId: null,
    },
    applicationPending: {
      applicationRefNumber: '',
      applicationDate: '',
      applicationCategory: '',
      documentId: null,
    },
    fostacTraining: {
      wantsToAddCertificate: null,
      holderName: 'Asha Patil',
      certificateNumber: '',
      trainingProgramme: '',
      issuingOrganisation: '',
      completionDate: '',
      validityDate: '',
      documentId: null,
    },
    accuracyConfirmed: true,
    lastStep: 'registration-summary',
    updatedAt: '2026-12-01T10:00:00.000Z',
    completedAt: '2026-12-01T10:05:00.000Z',
    ...overrides,
  };
}

function makeDocMeta(overrides = {}) {
  return {
    id: 'doc_1',
    profileId: 'ft_local_1',
    businessId: 'ft_local_1',
    category: 'fssai_certificate',
    displayName: 'fssai.pdf',
    fileUri: 'file:///docs/doc_1.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 16,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    verificationStatus: 'SAVED_LOCALLY',
    ...overrides,
  };
}

function bytesOf(arr) {
  return new Uint8Array(arr).buffer;
}

const PDF_BYTES = bytesOf([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
const JPG_BYTES = bytesOf([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_BYTES = bytesOf([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test('isDevDocumentSyncEnabled is disabled by default and in release builds', () => {
  assert.equal(isDevDocumentSyncEnabled({ isDev: true, flagValue: 'false' }), false);
  assert.equal(isDevDocumentSyncEnabled({ isDev: true, flagValue: undefined }), false);
  assert.equal(isDevDocumentSyncEnabled({ isDev: false, flagValue: 'true' }), false);
  assert.equal(isDevDocumentSyncEnabled({ isDev: true, flagValue: 'true' }), true);
});

test('registration creation, editing, and NOT_REGISTERED mapping work without blind upserts', async () => {
  const regRows = [];
  const client = {
    from: (table) => {
      assert.equal(table, 'ft_registrations');
      return {
        select: () => ({
          eq: (_c1, o) => ({
            eq: (_c2, b) => ({
              maybeSingle: async () => {
                const found = regRows.find((r) => r.owner_id === o && r.business_id === b) ?? null;
                return { data: found ? { id: found.id } : null, error: null };
              },
            }),
          }),
        }),
        insert: (payload) => {
          assert.equal(payload.owner_id, UID_A);
          assert.equal(payload.business_id, BIZ_A);
          const row = { id: 'reg-cloud-1', ...payload };
          regRows.push(row);
          return { select: () => ({ single: async () => ({ data: { id: row.id }, error: null }) }) };
        },
        update: (payload) => {
          assert.equal('owner_id' in payload, false);
          assert.equal('business_id' in payload, false);
          return {
            eq: (_c1, idVal) => ({
              eq: () => ({
                select: () => ({
                  single: async () => {
                    const row = regRows.find((r) => r.id === idVal);
                    Object.assign(row, payload);
                    return { data: { id: idVal }, error: null };
                  },
                }),
              }),
            }),
          };
        },
      };
    },
  };

  // Create
  const id1 = await syncRegistrationToCloud(client, UID_A, BIZ_A, makeSampleRegistration());
  assert.equal(id1, 'reg-cloud-1');
  assert.equal(regRows.length, 1);
  assert.equal(regRows[0].licence_number, '12345678901234');

  // Edit to NOT_REGISTERED without certificate
  const noCert = makeSampleRegistration({
    registrationType: 'NOT_REGISTERED',
    verificationStatus: 'NOT_PROVIDED',
    fssai: { ...makeSampleRegistration().fssai, fssaiNumber: '', documentId: null },
  });
  const mapped = mapRegistrationToFtRegistration(UID_A, BIZ_A, noCert);
  assert.equal(mapped.updatePayload.declaration, 'NOT_REGISTERED');
  assert.equal(mapped.updatePayload.licence_number, null);

  const id2 = await syncRegistrationToCloud(client, UID_A, BIZ_A, noCert);
  assert.equal(id2, 'reg-cloud-1');
  assert.equal(regRows.length, 1);
});

test('uploads valid PDF, JPG, PNG to correct private buckets and paths; rejects invalid files', async () => {
  resetDocumentSyncForTests();
  assert.equal(mapDocumentCategoryToBucket('fssai_certificate'), 'registration-documents');
  assert.equal(mapDocumentCategoryToBucket('fostac_certificate'), 'training-certificates');

  const uploaded = [];
  const docRows = [];
  const profileSyncStorage = makeMemoryStorage({
    [PROFILE_SYNC_STATE_KEY]: JSON.stringify({
      [UID_A]: { cloudIds: { ft_local_1: { cloudProfileId: PROF_A, cloudBusinessId: BIZ_A } }, queue: {} },
    }),
  });
  const docStorage = makeMemoryStorage();

  const mockClient = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: UID_A } } }, error: null }),
    },
    storage: {
      from: (bucket) => ({
        upload: async (path, buf, opts) => {
          uploaded.push({ bucket, path, size: buf.byteLength, contentType: opts.contentType, upsert: opts.upsert });
          return { data: { path }, error: null };
        },
      }),
    },
    from: (table) => {
      assert.equal(table, 'ft_documents');
      return {
        insert: (payload) => {
          const row = { id: `cloud-doc-${docRows.length + 1}`, ...payload };
          docRows.push(row);
          return { select: () => ({ single: async () => ({ data: { id: row.id }, error: null }) }) };
        },
      };
    },
  };

  let uuidIdx = 0;
  const uuids = [
    FILE_UUID,
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '33333333-3333-4333-8333-333333333333',
  ];

  // Valid PDF, JPG, PNG
  for (const [id, cat, name, mime, buf] of [
    ['doc_pdf', 'fssai_certificate', 'cert.pdf', 'application/pdf', PDF_BYTES],
    ['doc_jpg', 'street_vendor_certificate', 'cov.jpg', 'image/jpeg', JPG_BYTES],
    ['doc_png', 'fostac_certificate', 'fostac.png', 'image/png', PNG_BYTES],
  ]) {
    const res = await enqueueAndFlushDocumentUpload(
      makeDocMeta({ id, category: cat, displayName: name, mimeType: mime, sizeBytes: buf.byteLength }),
      {
        isEnabled: () => true,
        client: mockClient,
        storage: docStorage,
        profileSyncStorage,
        generateUuid: () => uuids[uuidIdx++],
        readFileArrayBuffer: async () => buf,
      }
    );
    assert.equal(res.documentsSynced, 1);
  }

  assert.equal(uploaded.length, 3);
  assert.equal(uploaded[0].bucket, 'registration-documents');
  assert.equal(uploaded[0].path, `${UID_A}/${BIZ_A}/${FILE_UUID}.pdf`);
  assert.equal(uploaded[0].upsert, false);
  assert.equal(uploaded[2].bucket, 'training-certificates');
  assert.equal(docRows.every((r) => r.original_name === null), true);

  // Reject empty, oversized, and mismatched magic bytes
  for (const [badId, badBuf, expectedErr] of [
    ['doc_empty', new ArrayBuffer(0), 'invalid_size_bytes'],
    ['doc_big', new ArrayBuffer(10_000_001), 'invalid_size_bytes'],
    ['doc_bad_magic', bytesOf([0x00, 0x01, 0x02, 0x03]), 'corrupted_file'],
  ]) {
    await enqueueAndFlushDocumentUpload(
      makeDocMeta({ id: badId, displayName: 'bad.pdf', mimeType: 'application/pdf', sizeBytes: badBuf.byteLength }),
      {
        isEnabled: () => true,
        client: mockClient,
        storage: docStorage,
        profileSyncStorage,
        generateUuid: () => '44444444-4444-4444-8444-444444444444',
        readFileArrayBuffer: async () => badBuf,
      }
    );
    const st = await getOwnerDocumentSyncState(UID_A, { storage: docStorage });
    assert.equal(st.documents[badId].status, 'failed');
    assert.equal(st.documents[badId].lastErrorCode, expectedErr);
  }
});

test('handles waiting_for_profile, metadata_pending retry without re-upload, restart recovery, and account isolation', async () => {
  resetDocumentSyncForTests();
  const docStorage = makeMemoryStorage();
  const profileSyncStorage = makeMemoryStorage();
  let activeUid = UID_A;
  let uploadCalls = 0;
  let metaCalls = 0;
  let failMetaOnce = true;

  const mockClient = {
    auth: {
      getSession: async () => ({
        data: { session: activeUid ? { user: { id: activeUid } } : null },
        error: null,
      }),
    },
    storage: {
      from: () => ({
        upload: async (path) => {
          uploadCalls += 1;
          return { data: { path }, error: null };
        },
      }),
    },
    from: (table) => {
      if (table === 'ft_businesses') {
        return {
          select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
        };
      }
      return {
        insert: () => ({
          select: () => ({
            single: async () => {
              metaCalls += 1;
              if (failMetaOnce) {
                failMetaOnce = false;
                return { data: null, error: { message: 'Network timeout' } };
              }
              return { data: { id: 'cloud-doc-recovered' }, error: null };
            },
          }),
        }),
      };
    },
  };

  // 1. Missing cloud business mapping -> waiting_for_profile (no upload!)
  let now = 1_000_000;
  await enqueueAndFlushDocumentUpload(makeDocMeta(), {
    isEnabled: () => true,
    client: mockClient,
    storage: docStorage,
    profileSyncStorage,
    now: () => now,
    generateUuid: () => FILE_UUID,
    readFileArrayBuffer: async () => PDF_BYTES,
  });
  assert.equal(uploadCalls, 0);
  let stA = await getOwnerDocumentSyncState(UID_A, { storage: docStorage });
  assert.equal(stA.documents.doc_1.status, 'waiting_for_profile');

  // 2. Account isolation: User B cannot process User A's waiting/pending job
  activeUid = UID_B;
  const resB = await processPendingDocumentSync({
    isEnabled: () => true,
    client: mockClient,
    storage: docStorage,
    profileSyncStorage,
    now: () => now,
  });
  assert.equal(resB.documentsSynced, 0);
  assert.equal(uploadCalls, 0);

  // 3. Business sync completes for User A; storage upload succeeds, metadata fails -> metadata_pending
  activeUid = UID_A;
  await profileSyncStorage.setItem(
    PROFILE_SYNC_STATE_KEY,
    JSON.stringify({
      [UID_A]: { cloudIds: { ft_local_1: { cloudProfileId: PROF_A, cloudBusinessId: BIZ_A } }, queue: {} },
    })
  );
  await processPendingDocumentSync({
    isEnabled: () => true,
    client: mockClient,
    storage: docStorage,
    profileSyncStorage,
    now: () => now,
    readFileArrayBuffer: async () => PDF_BYTES,
  });
  assert.equal(uploadCalls, 1);
  assert.equal(metaCalls, 1);
  stA = await getOwnerDocumentSyncState(UID_A, { storage: docStorage });
  assert.equal(stA.documents.doc_1.status, 'metadata_pending');

  // 4. Retry after backoff: retries metadata ONLY without re-uploading!
  now += 10_000;
  await processPendingDocumentSync({
    isEnabled: () => true,
    client: mockClient,
    storage: docStorage,
    profileSyncStorage,
    now: () => now,
    readFileArrayBuffer: async () => PDF_BYTES,
  });
  assert.equal(uploadCalls, 1); // Still 1!
  assert.equal(metaCalls, 2);
  stA = await getOwnerDocumentSyncState(UID_A, { storage: docStorage });
  assert.equal(stA.documents.doc_1.status, 'synced');
  assert.equal(stA.documents.doc_1.cloudDocumentId, 'cloud-doc-recovered');
});

test('secure preview prefers local file and falls back to short-lived signed URL when synced', async () => {
  const doc = makeDocMeta();
  const localRes = await resolveDocumentPreviewUri(doc, {
    localFileExists: () => true,
  });
  assert.deepEqual(localRes, { source: 'local', uri: doc.fileUri });

  const storage = makeMemoryStorage();
  await enqueueDocumentUpload(UID_A, doc, { storage, generateUuid: () => FILE_UUID });
  const all = JSON.parse(await storage.getItem('foodtrust.document_sync.state.v1'));
  all[UID_A].documents[doc.id].status = 'synced';
  all[UID_A].documents[doc.id].objectPath = `${UID_A}/${BIZ_A}/${FILE_UUID}.pdf`;
  await storage.setItem('foodtrust.document_sync.state.v1', JSON.stringify(all));

  const cloudRes = await resolveDocumentPreviewUri(doc, {
    isEnabled: () => true,
    localFileExists: () => false,
    storage,
    client: {
      auth: { getSession: async () => ({ data: { session: { user: { id: UID_A } } }, error: null }) },
      storage: {
        from: () => ({
          createSignedUrl: async (_path, ttl) => {
            assert.equal(ttl, 60);
            return { data: { signedUrl: 'https://example.supabase.co/signed-60s' }, error: null };
          },
        }),
      },
    },
  });
  assert.deepEqual(cloudRes, {
    source: 'signed_cloud',
    uri: 'https://example.supabase.co/signed-60s',
  });
});

test('enqueueAndFlushRegistrationSync respects disabled flag and missing session', async () => {
  const reg = makeSampleRegistration();
  const disabled = await enqueueAndFlushRegistrationSync(reg, { isEnabled: () => false });
  assert.equal(disabled.skippedReason, 'disabled');

  const noSess = await enqueueAndFlushRegistrationSync(reg, {
    isEnabled: () => true,
    client: { auth: { getSession: async () => ({ data: { session: null }, error: null }) } },
  });
  assert.equal(noSess.skippedReason, 'no_session');
});
