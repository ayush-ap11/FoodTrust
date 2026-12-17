import { detectUriScheme, isSameFileUri } from './documentImport';

export const MAX_PHOTO_UPLOAD_BYTES = 10_000_000;

export type PhotoSaveErrorCode =
  | 'camera_not_ready'
  | 'capture_failed'
  | 'invalid_photo_uri'
  | 'source_file_missing'
  | 'file_access_denied'
  | 'file_read_failed'
  | 'directory_creation_failed'
  | 'image_processing_failed'
  | 'file_copy_failed'
  | 'destination_verification_failed'
  | 'insufficient_storage'
  | 'invalid_image'
  | 'photo_too_large'
  | 'hash_failed'
  | 'location_unavailable'
  | 'metadata_save_failed'
  | 'upload_pending'
  | 'upload_failed';

export class PhotoSaveError extends Error {
  public readonly code: PhotoSaveErrorCode;
  public readonly stage: string;
  public readonly nativeCode?: string;

  constructor(
    code: PhotoSaveErrorCode,
    stage: string,
    message?: string,
    nativeCode?: string,
    cause?: unknown
  ) {
    super(message ?? code, cause !== undefined ? { cause } : undefined);
    this.name = 'PhotoSaveError';
    this.code = code;
    this.stage = stage;
    this.nativeCode = nativeCode;
  }
}

const KNOWN_PHOTO_ERROR_CODES: ReadonlySet<string> = new Set<PhotoSaveErrorCode>([
  'camera_not_ready',
  'capture_failed',
  'invalid_photo_uri',
  'source_file_missing',
  'file_access_denied',
  'file_read_failed',
  'directory_creation_failed',
  'image_processing_failed',
  'file_copy_failed',
  'destination_verification_failed',
  'insufficient_storage',
  'invalid_image',
  'photo_too_large',
  'hash_failed',
  'location_unavailable',
  'metadata_save_failed',
  'upload_pending',
  'upload_failed',
]);

export function classifyPhotoSaveError(
  error: unknown,
  fallback: PhotoSaveErrorCode = 'file_copy_failed'
): PhotoSaveErrorCode {
  if (error instanceof PhotoSaveError) {
    return error.code;
  }

  const rawMsg =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  const msg = rawMsg.trim();
  const lower = msg.toLowerCase();

  if (KNOWN_PHOTO_ERROR_CODES.has(msg)) {
    return msg as PhotoSaveErrorCode;
  }

  if (msg === 'corrupted_image' || msg === 'invalid_file_signature') {
    return 'invalid_image';
  }
  if (msg === 'storage_write_failed') {
    return 'destination_verification_failed';
  }
  if (msg === 'too_large') {
    return 'photo_too_large';
  }

  if (
    lower.includes('enospc') ||
    lower.includes('no space') ||
    lower.includes('disk full') ||
    lower.includes('insufficient storage')
  ) {
    return 'insufficient_storage';
  }

  if (
    lower.includes("missing 'read' permission") ||
    lower.includes('read permission') ||
    lower.includes('securityexception') ||
    lower.includes('permission denied') ||
    lower.includes('eacces') ||
    lower.includes('eperm')
  ) {
    return 'file_access_denied';
  }

  if (
    lower.includes('enoent') ||
    lower.includes('not found') ||
    lower.includes('does not exist') ||
    lower.includes('no such file')
  ) {
    return 'source_file_missing';
  }

  if (lower.includes('directory') || lower.includes('mkdir')) {
    return 'directory_creation_failed';
  }

  if (lower.includes('decode') || lower.includes('manipulat') || lower.includes('jpeg')) {
    return 'image_processing_failed';
  }

  if (lower.includes('hash') || lower.includes('digest') || lower.includes('sha256')) {
    return 'hash_failed';
  }

  if (lower.includes('copy')) {
    return 'file_copy_failed';
  }

  return fallback;
}

export function isValidJpegSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}

export interface PhotoStorageFsAdapter {
  getFileInfo(uri: string): Promise<{ exists: boolean; sizeBytes: number | null }>;
  readBytes(uri: string, maxBytes?: number): Promise<Uint8Array>;
  ensureDir(dirUri: string): Promise<void>;
  copyFile(sourceUri: string, targetUri: string): Promise<void>;
  writeBytes(targetUri: string, bytes: Uint8Array): Promise<void>;
  deleteFile?(uri: string): Promise<void>;
}

export interface PhotoStorageDiagnosticEvent {
  tag: 'PhotoImport';
  message: string;
  scheme?: string;
  sizeBytes?: number | null;
  sourceExists?: boolean;
  destinationExists?: boolean;
  errorCode?: PhotoSaveErrorCode;
}

function emitDiagnostic(
  onDiagnostic: ((event: PhotoStorageDiagnosticEvent) => void) | undefined,
  event: PhotoStorageDiagnosticEvent
): void {
  if (onDiagnostic) {
    onDiagnostic(event);
  }
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    const details = [
      event.scheme ? `scheme=${event.scheme}` : null,
      typeof event.sizeBytes === 'number' ? `size=${event.sizeBytes}` : null,
      typeof event.sourceExists === 'boolean' ? `srcExists=${event.sourceExists}` : null,
      typeof event.destinationExists === 'boolean' ? `dstExists=${event.destinationExists}` : null,
      event.errorCode ? `code=${event.errorCode}` : null,
    ]
      .filter(Boolean)
      .join(' ');
    console.info(`[${event.tag}] ${event.message}${details ? ` (${details})` : ''}`);
  }
}

export async function savePersistentPhotoFiles(params: {
  sourceMainUri: string;
  sourceThumbUri?: string;
  targetDirUri: string;
  targetMainUri: string;
  targetThumbUri: string;
  fs: PhotoStorageFsAdapter;
  onDiagnostic?: (event: PhotoStorageDiagnosticEvent) => void;
}): Promise<{
  mainSizeBytes: number;
  thumbSizeBytes: number;
}> {
  const {
    sourceMainUri,
    sourceThumbUri,
    targetDirUri,
    targetMainUri,
    targetThumbUri,
    fs,
    onDiagnostic,
  } = params;

  if (!sourceMainUri || !sourceMainUri.trim()) {
    throw new PhotoSaveError('invalid_photo_uri', 'validate_source', 'Empty photo URI');
  }

  if (isSameFileUri(sourceMainUri, targetMainUri)) {
    throw new PhotoSaveError(
      'invalid_photo_uri',
      'validate_source',
      'Source and destination URIs must differ'
    );
  }

  const scheme = detectUriScheme(sourceMainUri);
  emitDiagnostic(onDiagnostic, { tag: 'PhotoImport', message: 'Source inspected', scheme });

  // 1. Verify source existence and size (and probe direct read if metadata is inconclusive)
  let srcInfo: { exists: boolean; sizeBytes: number | null } = {
    exists: false,
    sizeBytes: null,
  };
  let metadataError: unknown = null;
  try {
    srcInfo = await fs.getFileInfo(sourceMainUri);
  } catch (err) {
    metadataError = err;
  }

  emitDiagnostic(onDiagnostic, {
    tag: 'PhotoImport',
    message: `Source exists: ${srcInfo.exists}`,
    scheme,
    sizeBytes: srcInfo.sizeBytes,
    sourceExists: srcInfo.exists,
  });

  // 2. Always attempt direct read to verify readability & JPEG signature
  //    (File.exists === false on Android can be a permission/cache-provider quirk)
  let headerBytes: Uint8Array;
  try {
    headerBytes = await fs.readBytes(sourceMainUri, 16);
  } catch (readErr) {
    if (metadataError) {
      const code = classifyPhotoSaveError(metadataError, 'file_access_denied');
      throw new PhotoSaveError(
        code,
        'inspect_source',
        metadataError instanceof Error ? metadataError.message : String(metadataError),
        undefined,
        metadataError
      );
    }
    const fallbackCode = srcInfo.exists ? 'file_read_failed' : 'source_file_missing';
    const code = classifyPhotoSaveError(readErr, fallbackCode);
    throw new PhotoSaveError(
      code,
      'read_source',
      readErr instanceof Error ? readErr.message : String(readErr),
      undefined,
      readErr
    );
  }

  if (headerBytes.byteLength <= 0 || (typeof srcInfo.sizeBytes === 'number' && srcInfo.exists && srcInfo.sizeBytes <= 0)) {
    throw new PhotoSaveError('invalid_image', 'inspect_source', 'Source photo is empty');
  }

  if (typeof srcInfo.sizeBytes === 'number' && srcInfo.sizeBytes > MAX_PHOTO_UPLOAD_BYTES) {
    throw new PhotoSaveError('photo_too_large', 'inspect_source', 'Source photo exceeds 10MB');
  }

  if (!isValidJpegSignature(headerBytes)) {
    throw new PhotoSaveError('invalid_image', 'validate_jpeg', 'Invalid JPEG signature');
  }
  emitDiagnostic(onDiagnostic, { tag: 'PhotoImport', message: 'Source readable & JPEG validated' });

  // 3. Ensure destination directory exists
  try {
    await fs.ensureDir(targetDirUri);
    emitDiagnostic(onDiagnostic, { tag: 'PhotoImport', message: 'Directory ready' });
  } catch (err) {
    const code = classifyPhotoSaveError(err, 'directory_creation_failed');
    throw new PhotoSaveError(code, 'ensure_dir', err instanceof Error ? err.message : String(err));
  }

  // 4. Copy main photo (with bytes write fallback if native copy rejects)
  try {
    await fs.copyFile(sourceMainUri, targetMainUri);
  } catch (copyErr) {
    try {
      const allBytes = await fs.readBytes(sourceMainUri);
      await fs.writeBytes(targetMainUri, allBytes);
    } catch (fallbackErr) {
      const code = classifyPhotoSaveError(fallbackErr, classifyPhotoSaveError(copyErr, 'file_copy_failed'));
      throw new PhotoSaveError(
        code,
        'copy_main',
        fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)
      );
    }
  }
  emitDiagnostic(onDiagnostic, { tag: 'PhotoImport', message: 'Persistent copy successful' });

  // 5. Copy thumbnail (fallback to main if thumb missing or fails)
  let thumbCopied = false;
  if (sourceThumbUri && sourceThumbUri.trim()) {
    try {
      const thumbInfo = await fs.getFileInfo(sourceThumbUri);
      if (thumbInfo.exists && (thumbInfo.sizeBytes ?? 1) > 0) {
        await fs.copyFile(sourceThumbUri, targetThumbUri);
        thumbCopied = true;
      }
    } catch {
      thumbCopied = false;
    }
  }
  if (!thumbCopied) {
    try {
      await fs.copyFile(targetMainUri, targetThumbUri);
    } catch {
      const mainBytes = await fs.readBytes(targetMainUri);
      await fs.writeBytes(targetThumbUri, mainBytes);
    }
  }

  // 6. Verify destination exists, is readable, and has valid JPEG signature & size
  const dstInfo = await fs.getFileInfo(targetMainUri);
  const dstThumbInfo = await fs.getFileInfo(targetThumbUri);
  if (!dstInfo.exists || (dstInfo.sizeBytes ?? 0) <= 0) {
    emitDiagnostic(onDiagnostic, {
      tag: 'PhotoImport',
      message: 'Destination verification failed',
      destinationExists: dstInfo.exists,
      sizeBytes: dstInfo.sizeBytes,
      errorCode: 'destination_verification_failed',
    });
    throw new PhotoSaveError(
      'destination_verification_failed',
      'verify_destination',
      'Saved photo missing or empty at destination'
    );
  }

  const dstHeader = await fs.readBytes(targetMainUri, 16);
  if (!isValidJpegSignature(dstHeader)) {
    throw new PhotoSaveError(
      'destination_verification_failed',
      'verify_destination',
      'Saved destination file failed JPEG check'
    );
  }

  emitDiagnostic(onDiagnostic, {
    tag: 'PhotoImport',
    message: 'Destination verified',
    destinationExists: true,
    sizeBytes: dstInfo.sizeBytes,
  });

  return {
    mainSizeBytes: dstInfo.sizeBytes ?? 0,
    thumbSizeBytes: dstThumbInfo.sizeBytes ?? dstInfo.sizeBytes ?? 0,
  };
}

export interface StagedPhotoDraft {
  captureId: string;
  operationId: string;
  category: string;
  stagedOriginalUri: string;
  stagedSizeBytes: number;
  width: number;
  height: number;
  capturedAtUtc: string;
  location: unknown;
  createdAt: string;
}

export interface DraftStoreAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const PHOTO_DRAFTS_STORAGE_KEY = '@foodtrust/photo_drafts_v1';
const memoryDrafts = new Map<string, StagedPhotoDraft>();

export function logPhotoStage(
  tag: 'PhotoCapture' | 'PhotoPreview' | 'PhotoSync',
  stage: string,
  operationId: string,
  extra?: Record<string, string | number | boolean | null | undefined>
): void {
  if (typeof __DEV__ === 'undefined' || !__DEV__) return;
  const suffix = extra
    ? Object.entries(extra)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${k}=${String(v)}`)
        .join(' ')
    : '';
  console.info(`[${tag}] ${stage} op=${operationId}${suffix ? ` ${suffix}` : ''}`);
}

async function persistDraftRecord(
  draft: StagedPhotoDraft,
  store?: DraftStoreAdapter
): Promise<void> {
  memoryDrafts.set(draft.captureId, draft);
  if (!store) return;
  try {
    const raw = await store.getItem(PHOTO_DRAFTS_STORAGE_KEY);
    const parsed: Record<string, StagedPhotoDraft> = raw ? JSON.parse(raw) : {};
    parsed[draft.captureId] = draft;
    await store.setItem(PHOTO_DRAFTS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Memory map still holds active draft
  }
}

async function readDraftRecord(
  captureId: string,
  store?: DraftStoreAdapter
): Promise<StagedPhotoDraft | null> {
  const fromMem = memoryDrafts.get(captureId);
  if (fromMem) return fromMem;
  if (!store) return null;
  try {
    const raw = await store.getItem(PHOTO_DRAFTS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, StagedPhotoDraft>;
    const found = parsed?.[captureId] ?? null;
    if (found) memoryDrafts.set(captureId, found);
    return found;
  } catch {
    return null;
  }
}

async function removeDraftRecord(
  captureId: string,
  store?: DraftStoreAdapter
): Promise<void> {
  memoryDrafts.delete(captureId);
  if (!store) return;
  try {
    const raw = await store.getItem(PHOTO_DRAFTS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, StagedPhotoDraft>;
    delete parsed[captureId];
    await store.setItem(PHOTO_DRAFTS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore
  }
}

export async function stageCapturedPhotoWithAdapter(params: {
  captureId: string;
  operationId: string;
  sourceUri: string;
  width: number;
  height: number;
  category: string;
  location: unknown;
  capturedAtUtc: string;
  stagingDirUri: string;
  stagedFileUri: string;
  fs: PhotoStorageFsAdapter;
  store?: DraftStoreAdapter;
}): Promise<StagedPhotoDraft> {
  const {
    captureId,
    operationId,
    sourceUri,
    width,
    height,
    category,
    location,
    capturedAtUtc,
    stagingDirUri,
    stagedFileUri,
    fs,
    store,
  } = params;

  if (!sourceUri || !sourceUri.trim()) {
    throw new PhotoSaveError('invalid_photo_uri', 'CAPTURE_RESOLVED', 'Empty camera URI');
  }

  const scheme = detectUriScheme(sourceUri);
  logPhotoStage('PhotoCapture', 'CAPTURE_RESOLVED', operationId, { scheme });

  let srcInfo: { exists: boolean; sizeBytes: number | null } = {
    exists: false,
    sizeBytes: null,
  };
  let metaErr: unknown = null;
  try {
    srcInfo = await fs.getFileInfo(sourceUri);
  } catch (err) {
    metaErr = err;
  }
  logPhotoStage('PhotoCapture', 'SOURCE_METADATA_CHECK', operationId, {
    srcExists: srcInfo.exists,
    srcSize: srcInfo.sizeBytes,
  });

  let headerBytes: Uint8Array;
  try {
    headerBytes = await fs.readBytes(sourceUri, 16);
  } catch (readErr) {
    const code = classifyPhotoSaveError(
      metaErr ?? readErr,
      srcInfo.exists ? 'file_read_failed' : 'source_file_missing'
    );
    throw new PhotoSaveError(
      code,
      'SOURCE_READ',
      readErr instanceof Error ? readErr.message : String(readErr),
      undefined,
      readErr
    );
  }

  if (headerBytes.byteLength <= 0 || !isValidJpegSignature(headerBytes)) {
    throw new PhotoSaveError('invalid_image', 'SOURCE_READ', 'Camera output is not a valid JPEG');
  }
  logPhotoStage('PhotoCapture', 'SOURCE_READ_SUCCESS', operationId, {
    bytesRead: headerBytes.byteLength,
  });

  try {
    await fs.ensureDir(stagingDirUri);
  } catch (err) {
    throw new PhotoSaveError(
      classifyPhotoSaveError(err, 'directory_creation_failed'),
      'STAGING_DIRECTORY_READY',
      err instanceof Error ? err.message : String(err),
      undefined,
      err
    );
  }
  logPhotoStage('PhotoCapture', 'STAGING_DIRECTORY_READY', operationId);

  logPhotoStage('PhotoCapture', 'STAGING_COPY_STARTED', operationId);
  try {
    await fs.copyFile(sourceUri, stagedFileUri);
  } catch (copyErr) {
    try {
      const fullBytes = await fs.readBytes(sourceUri);
      await fs.writeBytes(stagedFileUri, fullBytes);
    } catch (fallbackErr) {
      throw new PhotoSaveError(
        classifyPhotoSaveError(fallbackErr, classifyPhotoSaveError(copyErr, 'file_copy_failed')),
        'STAGING_COPY',
        fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr),
        undefined,
        fallbackErr
      );
    }
  }
  logPhotoStage('PhotoCapture', 'STAGING_COPY_COMPLETED', operationId);

  const dstInfo = await fs.getFileInfo(stagedFileUri);
  let dstHeader: Uint8Array;
  try {
    dstHeader = await fs.readBytes(stagedFileUri, 16);
  } catch (err) {
    throw new PhotoSaveError(
      classifyPhotoSaveError(err, 'destination_verification_failed'),
      'STAGING_FILE_VERIFIED',
      err instanceof Error ? err.message : String(err),
      undefined,
      err
    );
  }

  const finalSize = dstInfo.sizeBytes ?? 0;
  if (dstHeader.byteLength <= 0 || !isValidJpegSignature(dstHeader) || (dstInfo.exists && finalSize <= 0)) {
    throw new PhotoSaveError(
      'destination_verification_failed',
      'STAGING_FILE_VERIFIED',
      'Staged working copy failed verification'
    );
  }

  logPhotoStage('PhotoCapture', 'STAGING_FILE_VERIFIED', operationId, {
    dstExists: dstInfo.exists,
    dstSize: finalSize,
  });

  const draft: StagedPhotoDraft = {
    captureId,
    operationId,
    category,
    stagedOriginalUri: stagedFileUri,
    stagedSizeBytes: finalSize > 0 ? finalSize : srcInfo.sizeBytes ?? dstHeader.byteLength,
    width,
    height,
    capturedAtUtc,
    location,
    createdAt: new Date().toISOString(),
  };

  await persistDraftRecord(draft, store);
  return draft;
}

export async function resolveStagedPhotoDraftWithAdapter(
  captureId: string,
  fs: PhotoStorageFsAdapter,
  store?: DraftStoreAdapter
): Promise<StagedPhotoDraft> {
  if (!captureId || !captureId.trim()) {
    throw new PhotoSaveError('invalid_photo_uri', 'DRAFT_RESOLVED', 'Missing captureId');
  }
  const draft = await readDraftRecord(captureId, store);
  if (!draft) {
    throw new PhotoSaveError('source_file_missing', 'DRAFT_RESOLVED', 'Staged draft record missing');
  }

  const info = await fs.getFileInfo(draft.stagedOriginalUri).catch(() => ({
    exists: false,
    sizeBytes: null,
  }));
  try {
    const header = await fs.readBytes(draft.stagedOriginalUri, 16);
    if (!isValidJpegSignature(header)) {
      throw new PhotoSaveError('invalid_image', 'DRAFT_RESOLVED', 'Staged draft is not valid JPEG');
    }
  } catch (err) {
    if (err instanceof PhotoSaveError) throw err;
    throw new PhotoSaveError(
      classifyPhotoSaveError(err, info.exists ? 'file_read_failed' : 'source_file_missing'),
      'DRAFT_RESOLVED',
      err instanceof Error ? err.message : String(err),
      undefined,
      err
    );
  }

  return draft;
}

export async function discardStagedPhotoDraftWithAdapter(
  captureId: string,
  fs: PhotoStorageFsAdapter,
  store?: DraftStoreAdapter
): Promise<void> {
  if (!captureId) return;
  const draft = await readDraftRecord(captureId, store);
  await removeDraftRecord(captureId, store);
  if (draft?.stagedOriginalUri) {
    try {
      await fs.deleteFile?.(draft.stagedOriginalUri);
    } catch {
      // Ignore cleanup errors
    }
  }
}
