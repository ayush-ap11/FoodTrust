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

const {
  FOODTRUST_STORAGE_MAX_BYTES,
  STORAGE_BUCKETS,
  buildDocumentObjectKey,
  buildPremisesEvidenceObjectKey,
  getActiveSupabaseSessionUid,
  isCanonicalLowercaseUuid,
} = require('../../.tmp-test/lib/supabase/storage.js');

const UID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const BIZ = '22222222-2222-4222-8222-222222222222';
const ASSESS = '33333333-3333-4333-8333-333333333333';
const FILE_UUID = '44444444-4444-4444-8444-444444444444';

test('STORAGE_BUCKETS matches B05 private bucket specs and reserves digital-certificates', () => {
  assert.equal(FOODTRUST_STORAGE_MAX_BYTES, 10_000_000);
  assert.equal(STORAGE_BUCKETS['registration-documents'].isPublic, false);
  assert.equal(STORAGE_BUCKETS['training-certificates'].isPublic, false);
  assert.equal(STORAGE_BUCKETS['premises-evidence'].isPublic, false);
  assert.equal(STORAGE_BUCKETS['digital-certificates'].isPublic, false);
  assert.equal(STORAGE_BUCKETS['digital-certificates'].clientUploadAllowed, false);
  assert.deepEqual(STORAGE_BUCKETS['premises-evidence'].allowedMimeTypes, ['image/jpeg']);
});

test('buildDocumentObjectKey builds canonical keys for registration and training buckets', () => {
  const regJpg = buildDocumentObjectKey({
    bucket: 'registration-documents',
    sessionUid: UID,
    cloudBusinessId: BIZ,
    fileUuid: FILE_UUID,
    mimeType: 'image/jpeg',
    sizeBytes: 1,
  });
  assert.equal(regJpg.ok, true);
  assert.equal(regJpg.extension, 'jpg');
  assert.equal(regJpg.objectPath, `${UID}/${BIZ}/${FILE_UUID}.jpg`);

  const trainPdf = buildDocumentObjectKey({
    bucket: 'training-certificates',
    sessionUid: UID,
    cloudBusinessId: BIZ,
    fileUuid: FILE_UUID,
    mimeType: 'APPLICATION/PDF',
    sizeBytes: 10_000_000,
  });
  assert.equal(trainPdf.ok, true);
  assert.equal(trainPdf.extension, 'pdf');
  assert.equal(trainPdf.objectPath, `${UID}/${BIZ}/${FILE_UUID}.pdf`);
});

test('buildPremisesEvidenceObjectKey builds canonical jpg keys for premises-evidence', () => {
  const ev = buildPremisesEvidenceObjectKey({
    sessionUid: UID,
    cloudBusinessId: BIZ,
    cloudAssessmentId: ASSESS,
    fileUuid: FILE_UUID,
    mimeType: 'image/jpeg',
    sizeBytes: 256_000,
  });
  assert.equal(ev.ok, true);
  assert.equal(ev.bucket, 'premises-evidence');
  assert.equal(ev.objectPath, `${UID}/${BIZ}/${ASSESS}/${FILE_UUID}.jpg`);
});

test('rejects missing IDs, uppercase UUIDs, traversal, and arbitrary paths', () => {
  assert.equal(isCanonicalLowercaseUuid(UID.toUpperCase()), false);
  assert.equal(isCanonicalLowercaseUuid('../etc/passwd'), false);

  for (const badId of ['', '   ', UID.toUpperCase(), '../' + UID, 'ft_12345', 'a/b']) {
    assert.equal(
      buildDocumentObjectKey({
        bucket: 'registration-documents',
        sessionUid: badId,
        cloudBusinessId: BIZ,
        fileUuid: FILE_UUID,
        mimeType: 'image/png',
        sizeBytes: 1024,
      }).ok,
      false
    );
    assert.equal(
      buildPremisesEvidenceObjectKey({
        sessionUid: UID,
        cloudBusinessId: BIZ,
        cloudAssessmentId: badId,
        fileUuid: FILE_UUID,
        mimeType: 'image/jpeg',
        sizeBytes: 1024,
      }).ok,
      false
    );
  }
});

test('rejects invalid file sizes, unsupported MIME types, and digital-certificates writes', () => {
  for (const badSize of [0, -1, 1.5, 10_000_001, Number.NaN]) {
    const res = buildDocumentObjectKey({
      bucket: 'registration-documents',
      sessionUid: UID,
      cloudBusinessId: BIZ,
      fileUuid: FILE_UUID,
      mimeType: 'image/jpeg',
      sizeBytes: badSize,
    });
    assert.equal(res.ok, false);
    assert.equal(res.errorCode, 'invalid_size_bytes');
  }

  const badPremisesMime = buildPremisesEvidenceObjectKey({
    sessionUid: UID,
    cloudBusinessId: BIZ,
    cloudAssessmentId: ASSESS,
    fileUuid: FILE_UUID,
    mimeType: 'image/png',
    sizeBytes: 1024,
  });
  assert.equal(badPremisesMime.ok, false);
  assert.equal(badPremisesMime.errorCode, 'unsupported_mime_type');

  const badDocMime = buildDocumentObjectKey({
    bucket: 'registration-documents',
    sessionUid: UID,
    cloudBusinessId: BIZ,
    fileUuid: FILE_UUID,
    mimeType: 'image/webp',
    sizeBytes: 1024,
  });
  assert.equal(badDocMime.ok, false);
  assert.equal(badDocMime.errorCode, 'unsupported_mime_type');

  const reservedCert = buildDocumentObjectKey({
    bucket: 'digital-certificates',
    sessionUid: UID,
    cloudBusinessId: BIZ,
    fileUuid: FILE_UUID,
    mimeType: 'application/pdf',
    sizeBytes: 1024,
  });
  assert.equal(reservedCert.ok, false);
  assert.equal(reservedCert.errorCode, 'reserved_bucket');
});

test('getActiveSupabaseSessionUid returns only canonical lowercase session UUID', async () => {
  const validClient = {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: UID } } },
        error: null,
      }),
    },
  };
  assert.equal(await getActiveSupabaseSessionUid(validClient), UID);

  const missingClient = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
    },
  };
  assert.equal(await getActiveSupabaseSessionUid(missingClient), null);
});
