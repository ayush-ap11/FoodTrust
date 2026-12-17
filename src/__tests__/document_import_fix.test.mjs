import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

const {
  awaitSafely,
  classifyDocumentImportError,
  detectUriScheme,
  DocumentImportError,
  importDocumentFile,
  isSameFileUri,
} = require('../../.tmp-test/utils/documentImport.js');
const {
  isValidDocumentMagicBytes,
  validateDocumentCandidate,
} = require('../../.tmp-test/utils/registrationValidation.js');
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');

const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]); // %PDF-1.7
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const BAD_BYTES = new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07]);

function createMemoryFs(initialFiles = {}) {
  const files = new Map(Object.entries(initialFiles));
  const dirs = new Set();
  let copyFileCalls = 0;
  let copyContentCalls = 0;

  return {
    files,
    dirs,
    getCopyFileCalls: () => copyFileCalls,
    getCopyContentCalls: () => copyContentCalls,
    adapter: {
      ensureDir: async (dirUri) => {
        dirs.add(dirUri);
      },
      getFileInfo: async (uri) => {
        const bytes = files.get(uri);
        return {
          exists: Boolean(bytes),
          sizeBytes: bytes ? bytes.byteLength : null,
        };
      },
      readBytes: async (uri, maxBytes) => {
        const bytes = files.get(uri);
        if (!bytes) throw new Error('ENOENT: no such file');
        return typeof maxBytes === 'number' ? bytes.slice(0, maxBytes) : bytes;
      },
      copyFileUri: async (src, dst) => {
        copyFileCalls += 1;
        const bytes = files.get(src);
        if (!bytes) throw new Error('ENOENT: source missing');
        files.set(dst, bytes);
      },
      copyContentUri: async (src, dst) => {
        copyContentCalls += 1;
        const bytes = files.get(src);
        if (!bytes) throw new Error("Missing 'READ' permission for accessing the file.");
        files.set(dst, bytes);
      },
      fetchBytes: async (uri) => {
        const bytes = files.get(uri);
        if (!bytes) throw new Error("Missing 'READ' permission for accessing the file.");
        return bytes;
      },
      writeBytes: async (dst, bytes) => {
        files.set(dst, bytes);
      },
      deleteFile: async (dst) => {
        files.delete(dst);
      },
    },
  };
}

test('detectUriScheme and isSameFileUri handle content:// and file:// URIs', () => {
  assert.equal(detectUriScheme('content://com.android.providers.downloads/document/42'), 'content');
  assert.equal(detectUriScheme('file:///data/user/0/app/cache/doc.pdf'), 'file');
  assert.equal(detectUriScheme('/data/user/0/app/cache/doc.pdf'), 'file');
  assert.equal(
    isSameFileUri(
      'file:///data/user/0/foodtrust_docs/my%20cert.pdf',
      '/data/user/0/foodtrust_docs/my cert.pdf'
    ),
    true
  );
  assert.equal(
    isSameFileUri('file:///a/1.pdf', 'file:///a/2.pdf'),
    false
  );
});

test('magic bytes validate full PDF, JPEG, and 8-byte PNG signatures', () => {
  assert.equal(isValidDocumentMagicBytes(PDF_BYTES, 'application/pdf'), true);
  assert.equal(isValidDocumentMagicBytes(JPEG_BYTES, 'image/jpeg'), true);
  assert.equal(isValidDocumentMagicBytes(PNG_BYTES, 'image/png'), true);
  assert.equal(
    isValidDocumentMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x00, 0x00, 0x00]), 'image/png'),
    false
  );
  assert.equal(isValidDocumentMagicBytes(BAD_BYTES, 'application/pdf'), false);
});

test('validateDocumentCandidate handles generic MIME, uppercase extensions, Unicode names, and 10MB cap', () => {
  const genericPdf = validateDocumentCandidate({
    name: 'फूड लाइसेंस (2026).PDF',
    mimeType: 'application/octet-stream',
    sizeBytes: 2048,
    headerBytes: PDF_BYTES,
  });
  assert.equal(genericPdf.valid, true);
  assert.equal(genericPdf.normalizedMime, 'application/pdf');

  const uppercasePng = validateDocumentCandidate({
    name: 'SHOP PHOTO.JPG',
    mimeType: 'image/jpeg',
    sizeBytes: 4096,
    headerBytes: PNG_BYTES,
  });
  assert.equal(uppercasePng.valid, true);
  assert.equal(uppercasePng.normalizedMime, 'image/png');

  const over10Mb = validateDocumentCandidate({
    name: 'large.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 10_000_001,
    headerBytes: PDF_BYTES,
  });
  assert.equal(over10Mb.valid, false);
  assert.equal(over10Mb.errorCode, 'too_large');
});

test('importDocumentFile never invokes File.copy on content:// URIs', async () => {
  const src = 'content://com.android.providers.downloads/document/101';
  const mem = createMemoryFs({ [src]: PDF_BYTES });

  const result = await importDocumentFile(
    {
      sourceUri: src,
      displayName: 'FSSAI Certificate.PDF',
      mimeType: 'application/octet-stream',
      reportedSizeBytes: PDF_BYTES.byteLength,
      targetDirUri: 'file:///app/foodtrust_docs/owner_1',
      targetFileNameWithoutExt: 'doc_1',
    },
    mem.adapter
  );

  assert.equal(mem.getCopyFileCalls(), 0);
  assert.equal(mem.getCopyContentCalls(), 1);
  assert.equal(result.normalizedMime, 'application/pdf');
  assert.equal(result.ext, 'pdf');
  assert.equal(mem.files.has(result.targetUri), true);
});

test('importDocumentFile handles file:// cache URIs, delayed async copy, and creates target dir', async () => {
  const src = 'file:///data/cache/DocumentPicker/cert.png';
  const mem = createMemoryFs({ [src]: PNG_BYTES });
  const baseCopy = mem.adapter.copyFileUri;
  mem.adapter.copyFileUri = async (s, d) => {
    await new Promise((r) => setTimeout(r, 15));
    return baseCopy(s, d);
  };

  const result = await importDocumentFile(
    {
      sourceUri: src,
      displayName: 'cert.png',
      mimeType: 'image/png',
      targetDirUri: 'file:///app/foodtrust_docs/owner_1',
      targetFileNameWithoutExt: 'doc_2',
    },
    mem.adapter
  );

  assert.equal(mem.dirs.has('file:///app/foodtrust_docs/owner_1'), true);
  assert.equal(mem.getCopyFileCalls(), 1);
  assert.equal(result.sizeBytes, PNG_BYTES.byteLength);
  assert.equal(result.normalizedMime, 'image/png');
});

test('importDocumentFile catches rejected native copy promises without uncaught rejections', async () => {
  const src = 'file:///data/cache/photo.jpg';
  const mem = createMemoryFs({ [src]: JPEG_BYTES });
  mem.adapter.copyFileUri = () =>
    Promise.reject(new Error("Call to function 'FileSystemFile.copy' has been rejected. Caused by: Missing 'READ' permission for accessing the file."));
  // Simulate readBytes also failing on restricted file so error bubbles cleanly
  mem.adapter.readBytes = async (_uri, maxBytes) => {
    if (typeof maxBytes === 'number') return JPEG_BYTES.slice(0, maxBytes);
    throw new Error("Missing 'READ' permission for accessing the file.");
  };

  await assert.rejects(
    () =>
      importDocumentFile(
        {
          sourceUri: src,
          displayName: 'photo.jpg',
          mimeType: 'image/jpeg',
          reportedSizeBytes: JPEG_BYTES.byteLength,
          targetDirUri: 'file:///app/foodtrust_docs/owner_1',
          targetFileNameWithoutExt: 'doc_3',
        },
        mem.adapter
      ),
    (err) => err instanceof DocumentImportError && err.code === 'file_access_denied'
  );
  assert.equal(mem.files.has('file:///app/foodtrust_docs/owner_1/doc_3.jpg'), false);
});

test('importDocumentFile avoids self-copy when source and target are identical', async () => {
  const target = 'file:///app/foodtrust_docs/owner_1/doc_same.pdf';
  const mem = createMemoryFs({ [target]: PDF_BYTES });

  const result = await importDocumentFile(
    {
      sourceUri: target,
      displayName: 'doc_same.pdf',
      mimeType: 'application/pdf',
      targetDirUri: 'file:///app/foodtrust_docs/owner_1',
      targetFileNameWithoutExt: 'doc_same',
    },
    mem.adapter
  );

  assert.equal(mem.getCopyFileCalls(), 0);
  assert.equal(result.targetUri, target);
  assert.equal(result.sizeBytes, PDF_BYTES.byteLength);
});

test('importDocumentFile classifies missing file, empty file, invalid signature, and ENOSPC accurately', async () => {
  const mem = createMemoryFs({
    'file:///empty.pdf': new Uint8Array(0),
    'file:///bad.pdf': BAD_BYTES,
    'file:///valid.pdf': PDF_BYTES,
  });

  await assert.rejects(
    () =>
      importDocumentFile(
        {
          sourceUri: 'file:///missing.pdf',
          displayName: 'missing.pdf',
          mimeType: 'application/pdf',
          targetDirUri: 'file:///app/docs',
          targetFileNameWithoutExt: 'd1',
        },
        mem.adapter
      ),
    (err) => err instanceof DocumentImportError && err.code === 'file_not_found'
  );

  await assert.rejects(
    () =>
      importDocumentFile(
        {
          sourceUri: 'file:///empty.pdf',
          displayName: 'empty.pdf',
          mimeType: 'application/pdf',
          reportedSizeBytes: 0,
          targetDirUri: 'file:///app/docs',
          targetFileNameWithoutExt: 'd2',
        },
        mem.adapter
      ),
    (err) => err instanceof DocumentImportError && err.code === 'empty_file'
  );

  await assert.rejects(
    () =>
      importDocumentFile(
        {
          sourceUri: 'file:///bad.pdf',
          displayName: 'bad.pdf',
          mimeType: 'application/pdf',
          reportedSizeBytes: BAD_BYTES.byteLength,
          targetDirUri: 'file:///app/docs',
          targetFileNameWithoutExt: 'd3',
        },
        mem.adapter
      ),
    (err) => err instanceof DocumentImportError && err.code === 'invalid_file_signature'
  );

  mem.adapter.copyFileUri = async () => {
    throw new Error('ENOSPC: no space left on device');
  };
  mem.adapter.readBytes = async (_u, maxBytes) => {
    if (typeof maxBytes === 'number') return PDF_BYTES.slice(0, maxBytes);
    throw new Error('ENOSPC: no space left on device');
  };

  await assert.rejects(
    () =>
      importDocumentFile(
        {
          sourceUri: 'file:///valid.pdf',
          displayName: 'valid.pdf',
          mimeType: 'application/pdf',
          reportedSizeBytes: PDF_BYTES.byteLength,
          targetDirUri: 'file:///app/docs',
          targetFileNameWithoutExt: 'd4',
        },
        mem.adapter
      ),
    (err) => err instanceof DocumentImportError && err.code === 'insufficient_storage'
  );
});

test('error classification distinguishes permission, network, and decode errors from storage/corruption', () => {
  assert.equal(
    classifyDocumentImportError(new Error("Missing 'READ' permission for accessing the file.")),
    'file_access_denied'
  );
  assert.equal(
    classifyDocumentImportError(new Error('Network request timed out')),
    'network_unavailable'
  );
  assert.equal(
    classifyDocumentImportError(new Error('Failed to decode image')),
    'image_decode_failed'
  );
  assert.equal(awaitSafely(42) instanceof Promise, true);
});

test('en, hi, and mr translations include all granular document error keys', () => {
  const requiredKeys = [
    'unsupported_type',
    'unsupported_format',
    'empty_file',
    'too_large',
    'file_too_large',
    'corrupted_file',
    'invalid_file_signature',
    'image_decode_failed',
    'storage_failed',
    'insufficient_storage',
    'file_access_denied',
    'file_not_found',
    'file_unavailable',
    'file_read_failed',
    'file_copy_failed',
    'upload_failed',
    'network_unavailable',
  ];

  for (const key of requiredKeys) {
    assert.ok(en.registration.documents.errors[key]?.length > 0, `en missing ${key}`);
    assert.ok(hi.registration.documents.errors[key]?.length > 0, `hi missing ${key}`);
    assert.ok(mr.registration.documents.errors[key]?.length > 0, `mr missing ${key}`);
  }
});
