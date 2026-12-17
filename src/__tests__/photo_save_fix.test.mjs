import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);

const {
  MAX_PHOTO_UPLOAD_BYTES,
  PhotoSaveError,
  classifyPhotoSaveError,
  discardStagedPhotoDraftWithAdapter,
  isValidJpegSignature,
  resolveStagedPhotoDraftWithAdapter,
  savePersistentPhotoFiles,
  stageCapturedPhotoWithAdapter,
} = require('../../.tmp-test/utils/photoStorage.js');

function createMemoryDraftStore() {
  const map = new Map();
  return {
    async getItem(key) {
      return map.get(key) ?? null;
    },
    async setItem(key, value) {
      map.set(key, value);
    },
  };
}

const VALID_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

function createMemoryFs(initialFiles = {}, initialDirs = []) {
  const files = new Map(Object.entries(initialFiles));
  const dirs = new Set(initialDirs);

  return {
    files,
    dirs,
    adapter: {
      async getFileInfo(uri) {
        const bytes = files.get(uri);
        if (!bytes) return { exists: false, sizeBytes: null };
        return { exists: true, sizeBytes: bytes.byteLength };
      },
      async readBytes(uri, maxBytes) {
        const bytes = files.get(uri);
        if (!bytes) throw new Error('ENOENT: no such file');
        return typeof maxBytes === 'number' ? bytes.slice(0, maxBytes) : bytes;
      },
      async ensureDir(dirUri) {
        dirs.add(dirUri);
      },
      async copyFile(sourceUri, targetUri) {
        const bytes = files.get(sourceUri);
        if (!bytes) throw new Error('ENOENT: source missing');
        files.set(targetUri, new Uint8Array(bytes));
      },
      async writeBytes(targetUri, bytes) {
        files.set(targetUri, new Uint8Array(bytes));
      },
      async deleteFile(uri) {
        files.delete(uri);
      },
    },
  };
}

test('savePersistentPhotoFiles saves valid camera JPEG and creates missing directory', async () => {
  const mem = createMemoryFs({
    'file:///cache/cam_main.jpg': VALID_JPEG,
    'file:///cache/cam_thumb.jpg': VALID_JPEG,
  });

  const res = await savePersistentPhotoFiles({
    sourceMainUri: 'file:///cache/cam_main.jpg',
    sourceThumbUri: 'file:///cache/cam_thumb.jpg',
    targetDirUri: 'file:///docs/foodtrust/premises/p1/a1',
    targetMainUri: 'file:///docs/foodtrust/premises/p1/a1/ev_1.jpg',
    targetThumbUri: 'file:///docs/foodtrust/premises/p1/a1/thumb_1.jpg',
    fs: mem.adapter,
  });

  assert.equal(res.mainSizeBytes, VALID_JPEG.byteLength);
  assert.equal(mem.dirs.has('file:///docs/foodtrust/premises/p1/a1'), true);
  assert.equal(mem.files.has('file:///docs/foodtrust/premises/p1/a1/ev_1.jpg'), true);
  assert.equal(mem.files.has('file:///docs/foodtrust/premises/p1/a1/thumb_1.jpg'), true);
});

test('savePersistentPhotoFiles succeeds when directory already exists and copy is delayed', async () => {
  const mem = createMemoryFs(
    { 'file:///cache/cam_main.jpg': VALID_JPEG },
    ['file:///docs/foodtrust/premises/p1/a1']
  );

  const originalCopy = mem.adapter.copyFile;
  mem.adapter.copyFile = async (src, dst) => {
    await new Promise((r) => setTimeout(r, 15));
    return originalCopy(src, dst);
  };

  const res = await savePersistentPhotoFiles({
    sourceMainUri: 'file:///cache/cam_main.jpg',
    targetDirUri: 'file:///docs/foodtrust/premises/p1/a1',
    targetMainUri: 'file:///docs/foodtrust/premises/p1/a1/ev_2.jpg',
    targetThumbUri: 'file:///docs/foodtrust/premises/p1/a1/thumb_2.jpg',
    fs: mem.adapter,
  });

  assert.equal(res.mainSizeBytes, VALID_JPEG.byteLength);
  assert.equal(mem.files.has('file:///docs/foodtrust/premises/p1/a1/thumb_2.jpg'), true);
});

test('savePersistentPhotoFiles falls back to readBytes + writeBytes if native copyFile rejects', async () => {
  const mem = createMemoryFs({ 'file:///cache/cam_main.jpg': VALID_JPEG });
  mem.adapter.copyFile = async () => {
    throw new Error("Call to function 'FileSystemFile.copy' has been rejected");
  };

  const res = await savePersistentPhotoFiles({
    sourceMainUri: 'file:///cache/cam_main.jpg',
    targetDirUri: 'file:///docs/foodtrust/premises/p1/a1',
    targetMainUri: 'file:///docs/foodtrust/premises/p1/a1/ev_3.jpg',
    targetThumbUri: 'file:///docs/foodtrust/premises/p1/a1/thumb_3.jpg',
    fs: mem.adapter,
  });

  assert.equal(res.mainSizeBytes, VALID_JPEG.byteLength);
  assert.equal(mem.files.has('file:///docs/foodtrust/premises/p1/a1/ev_3.jpg'), true);
});

test('savePersistentPhotoFiles classifies missing file, read permission denial, invalid JPEG, and >10MB', async () => {
  const mem = createMemoryFs({
    'file:///cache/not_jpeg.bin': new Uint8Array([0x00, 0x01, 0x02, 0x03]),
    'file:///cache/huge.jpg': VALID_JPEG,
  });

  await assert.rejects(
    () =>
      savePersistentPhotoFiles({
        sourceMainUri: 'file:///cache/missing.jpg',
        targetDirUri: 'file:///docs/foodtrust/premises/p1/a1',
        targetMainUri: 'file:///docs/foodtrust/premises/p1/a1/ev_m.jpg',
        targetThumbUri: 'file:///docs/foodtrust/premises/p1/a1/thumb_m.jpg',
        fs: mem.adapter,
      }),
    (err) => err instanceof PhotoSaveError && err.code === 'source_file_missing'
  );

  await assert.rejects(
    () =>
      savePersistentPhotoFiles({
        sourceMainUri: 'file:///cache/not_jpeg.bin',
        targetDirUri: 'file:///docs/foodtrust/premises/p1/a1',
        targetMainUri: 'file:///docs/foodtrust/premises/p1/a1/ev_bad.jpg',
        targetThumbUri: 'file:///docs/foodtrust/premises/p1/a1/thumb_bad.jpg',
        fs: mem.adapter,
      }),
    (err) => err instanceof PhotoSaveError && err.code === 'invalid_image'
  );

  // Simulate > 10MB file
  mem.adapter.getFileInfo = async () => ({
    exists: true,
    sizeBytes: MAX_PHOTO_UPLOAD_BYTES + 1,
  });
  await assert.rejects(
    () =>
      savePersistentPhotoFiles({
        sourceMainUri: 'file:///cache/huge.jpg',
        targetDirUri: 'file:///docs/foodtrust/premises/p1/a1',
        targetMainUri: 'file:///docs/foodtrust/premises/p1/a1/ev_h.jpg',
        targetThumbUri: 'file:///docs/foodtrust/premises/p1/a1/thumb_h.jpg',
        fs: mem.adapter,
      }),
    (err) => err instanceof PhotoSaveError && err.code === 'photo_too_large'
  );

  // Simulate read permission denial on source
  mem.adapter.getFileInfo = async () => {
    throw new Error("Missing 'READ' permission for accessing the file");
  };
  mem.adapter.readBytes = async () => {
    throw new Error("Missing 'READ' permission for accessing the file");
  };
  await assert.rejects(
    () =>
      savePersistentPhotoFiles({
        sourceMainUri: 'file:///cache/huge.jpg',
        targetDirUri: 'file:///docs/foodtrust/premises/p1/a1',
        targetMainUri: 'file:///docs/foodtrust/premises/p1/a1/ev_p.jpg',
        targetThumbUri: 'file:///docs/foodtrust/premises/p1/a1/thumb_p.jpg',
        fs: mem.adapter,
      }),
    (err) => err instanceof PhotoSaveError && err.code === 'file_access_denied'
  );
});

test('classifyPhotoSaveError maps ENOSPC to insufficient_storage and preserves PhotoSaveError codes', () => {
  assert.equal(
    classifyPhotoSaveError(new Error('ENOSPC: no space left on device')),
    'insufficient_storage'
  );
  assert.equal(
    classifyPhotoSaveError(new Error('EACCES: permission denied')),
    'file_access_denied'
  );
  assert.equal(
    classifyPhotoSaveError(new Error('ENOENT: no such file or directory')),
    'source_file_missing'
  );
  assert.equal(isValidJpegSignature(VALID_JPEG), true);
  assert.equal(isValidJpegSignature(new Uint8Array([0x89, 0x50, 0x4e])), false);
});

test('Staged photo survives temporary camera URI deletion after navigation and resolves in preview', async () => {
  const mem = createMemoryFs({
    'file:///cache/camera/IMG_001.jpg': VALID_JPEG,
  });
  const store = createMemoryDraftStore();

  const staged = await stageCapturedPhotoWithAdapter({
    captureId: 'cap_test_1',
    operationId: 'op_test_1',
    sourceUri: 'file:///cache/camera/IMG_001.jpg',
    width: 1200,
    height: 900,
    category: 'SHOP_EXTERIOR',
    location: {
      latitude: null,
      longitude: null,
      accuracyMeters: null,
      locationCapturedAtUtc: null,
      locationStatus: 'unavailable',
      locationPrecision: 'unknown',
      locationAccuracyTier: 'unknown',
      isStaleLocation: false,
    },
    capturedAtUtc: '2026-12-17T06:00:00.000Z',
    stagingDirUri: 'file:///docs/foodtrust/photo-drafts',
    stagedFileUri: 'file:///docs/foodtrust/photo-drafts/cap_test_1_orig.jpg',
    fs: mem.adapter,
    store,
  });

  // Simulate OS / camera cache eviction after camera unmount
  mem.files.delete('file:///cache/camera/IMG_001.jpg');

  // Preview resolves staged draft cleanly
  const resolved = await resolveStagedPhotoDraftWithAdapter(staged.captureId, mem.adapter, store);
  assert.equal(resolved.stagedOriginalUri, 'file:///docs/foodtrust/photo-drafts/cap_test_1_orig.jpg');

  // Persistent save from staged draft succeeds
  const saved = await savePersistentPhotoFiles({
    sourceMainUri: resolved.stagedOriginalUri,
    targetDirUri: 'file:///docs/foodtrust/premises/p1/a1',
    targetMainUri: 'file:///docs/foodtrust/premises/p1/a1/ev_final.jpg',
    targetThumbUri: 'file:///docs/foodtrust/premises/p1/a1/thumb_final.jpg',
    fs: mem.adapter,
  });
  assert.equal(saved.mainSizeBytes, VALID_JPEG.byteLength);

  // Explicit discard cleans up staged draft
  await discardStagedPhotoDraftWithAdapter(staged.captureId, mem.adapter, store);
  assert.equal(mem.files.has('file:///docs/foodtrust/photo-drafts/cap_test_1_orig.jpg'), false);
  await assert.rejects(
    () => resolveStagedPhotoDraftWithAdapter(staged.captureId, mem.adapter, store),
    (err) => err instanceof PhotoSaveError && err.code === 'source_file_missing'
  );
});

test('Inconclusive metadata (exists=false) still succeeds when direct binary read succeeds', async () => {
  const mem = createMemoryFs({
    'file:///cache/camera/IMG_INCONCLUSIVE.jpg': VALID_JPEG,
  });
  const store = createMemoryDraftStore();

  mem.adapter.getFileInfo = async (uri) => {
    if (uri.includes('IMG_INCONCLUSIVE')) {
      return { exists: false, sizeBytes: null };
    }
    const bytes = mem.files.get(uri);
    return bytes ? { exists: true, sizeBytes: bytes.byteLength } : { exists: false, sizeBytes: null };
  };

  const staged = await stageCapturedPhotoWithAdapter({
    captureId: 'cap_test_2',
    operationId: 'op_test_2',
    sourceUri: 'file:///cache/camera/IMG_INCONCLUSIVE.jpg',
    width: 800,
    height: 600,
    category: 'SHOP_EXTERIOR',
    location: {
      latitude: null,
      longitude: null,
      accuracyMeters: null,
      locationCapturedAtUtc: null,
      locationStatus: 'unavailable',
      locationPrecision: 'unknown',
      locationAccuracyTier: 'unknown',
      isStaleLocation: false,
    },
    capturedAtUtc: '2026-12-17T06:00:00.000Z',
    stagingDirUri: 'file:///docs/foodtrust/photo-drafts',
    stagedFileUri: 'file:///docs/foodtrust/photo-drafts/cap_test_2_orig.jpg',
    fs: mem.adapter,
    store,
  });

  assert.equal(staged.captureId, 'cap_test_2');
  assert.equal(mem.files.has('file:///docs/foodtrust/photo-drafts/cap_test_2_orig.jpg'), true);
});

test('camera.tsx and photo-preview.tsx use captureId staging without premature unmount cleanup', () => {
  const cameraSrc = readFileSync(resolve('src/app/(premises)/camera.tsx'), 'utf8');
  assert.ok(cameraSrc.includes('stageCapturedPhoto'));
  assert.ok(cameraSrc.includes('captureId: staged.captureId'));
  assert.ok(cameraSrc.includes('runPhotoPipelineSelfTest'));

  const previewSrc = readFileSync(resolve('src/app/(premises)/photo-preview.tsx'), 'utf8');
  assert.ok(previewSrc.includes('resolveStagedPhotoDraft'));
  assert.ok(previewSrc.includes('discardStagedPhotoDraft'));
  assert.ok(previewSrc.includes('saveLockRef'));
  assert.ok(previewSrc.includes('classifyPhotoSaveError'));
  assert.ok(previewSrc.includes('accessDeniedError'));
  assert.ok(previewSrc.includes('missingFileError'));
  assert.ok(previewSrc.includes('processingError'));

  const repoSrc = readFileSync(resolve('src/storage/LocalPhotoEvidenceRepository.ts'), 'utf8');
  assert.ok(repoSrc.includes("'foodtrust'"));
  assert.ok(repoSrc.includes("'premises'"));
  assert.ok(repoSrc.includes('savePersistentPhotoFiles'));
});
