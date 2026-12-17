import { validateDocumentCandidate } from './registrationValidation';

export type DocumentImportErrorCode =
  | 'file_access_denied'
  | 'file_not_found'
  | 'file_unavailable'
  | 'file_read_failed'
  | 'file_copy_failed'
  | 'insufficient_storage'
  | 'unsupported_format'
  | 'invalid_file_signature'
  | 'empty_file'
  | 'file_too_large'
  | 'image_decode_failed'
  | 'upload_failed'
  | 'network_unavailable'
  | 'storage_failed';

export class DocumentImportError extends Error {
  public readonly code: DocumentImportErrorCode;

  constructor(code: DocumentImportErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'DocumentImportError';
    this.code = code;
  }
}

export type UriScheme = 'content' | 'file' | 'http' | 'other';

export function detectUriScheme(uri: string): UriScheme {
  const lower = uri.trim().toLowerCase();
  if (lower.startsWith('content://')) return 'content';
  if (lower.startsWith('file://')) return 'file';
  if (lower.startsWith('http://') || lower.startsWith('https://')) return 'http';
  if (lower.startsWith('/')) return 'file';
  return 'other';
}

export function normalizeComparableUri(uri: string): string {
  const trimmed = uri.trim();
  const withoutScheme = trimmed.replace(/^file:\/\//i, '');
  try {
    return decodeURIComponent(withoutScheme).replace(/\\/g, '/');
  } catch {
    return withoutScheme.replace(/\\/g, '/');
  }
}

export function isSameFileUri(a: string, b: string): boolean {
  if (!a || !b) return false;
  return normalizeComparableUri(a) === normalizeComparableUri(b);
}

const KNOWN_ERROR_CODES: ReadonlySet<string> = new Set<DocumentImportErrorCode>([
  'file_access_denied',
  'file_not_found',
  'file_unavailable',
  'file_read_failed',
  'file_copy_failed',
  'insufficient_storage',
  'unsupported_format',
  'invalid_file_signature',
  'empty_file',
  'file_too_large',
  'image_decode_failed',
  'upload_failed',
  'network_unavailable',
  'storage_failed',
]);

export function classifyDocumentImportError(
  error: unknown,
  fallback: DocumentImportErrorCode = 'file_read_failed'
): DocumentImportErrorCode {
  if (error instanceof DocumentImportError) {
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

  if (KNOWN_ERROR_CODES.has(msg)) {
    return msg as DocumentImportErrorCode;
  }

  // Legacy validation error codes from validateDocumentCandidate
  if (msg === 'unsupported_type') return 'unsupported_format';
  if (msg === 'too_large') return 'file_too_large';
  if (msg === 'corrupted_file') return 'invalid_file_signature';
  if (msg === 'empty_file') return 'empty_file';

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
    lower.includes('enospc') ||
    lower.includes('no space') ||
    lower.includes('disk full') ||
    lower.includes('insufficient storage')
  ) {
    return 'insufficient_storage';
  }

  if (
    lower.includes('enoent') ||
    lower.includes('not found') ||
    lower.includes('does not exist') ||
    lower.includes('no such file')
  ) {
    return 'file_not_found';
  }

  if (
    lower.includes('unavailable') ||
    lower.includes('not downloaded') ||
    lower.includes('cloud') ||
    lower.includes('provider')
  ) {
    return 'file_unavailable';
  }

  if (lower.includes('decode') || lower.includes('corrupt image')) {
    return 'image_decode_failed';
  }

  if (
    lower.includes('network') ||
    lower.includes('offline') ||
    lower.includes('timed out') ||
    lower.includes('timeout')
  ) {
    return 'network_unavailable';
  }

  if (lower.includes('copy')) {
    return 'file_copy_failed';
  }

  return fallback;
}

/**
 * Awaits a value or Promise (including native bridge promises that may reject
 * asynchronously even when typed synchronously) so rejections are always caught.
 */
export async function awaitSafely<T>(valueOrPromise: T | Promise<T>): Promise<T> {
  return await Promise.resolve(valueOrPromise);
}

export interface DocumentImportLogMeta {
  stage: string;
  uriScheme?: UriScheme;
  mimeType?: string | null;
  sizeBytes?: number | null;
  errorCode?: DocumentImportErrorCode | string;
}

export function logDocumentImportStage(meta: DocumentImportLogMeta): void {
  const isDev =
    typeof __DEV__ !== 'undefined'
      ? __DEV__
      : process.env.NODE_ENV !== 'production';
  if (!isDev) return;

  // Never log full file paths, original filenames, file contents, Base64, or PII.
  console.info('[DocumentImport]', {
    stage: meta.stage,
    uriScheme: meta.uriScheme ?? 'other',
    mimeType: meta.mimeType ?? 'unknown',
    sizeBytes: typeof meta.sizeBytes === 'number' ? meta.sizeBytes : null,
    errorCode: meta.errorCode ?? null,
  });
}

export interface DocumentImportFsAdapter {
  ensureDir: (dirUri: string) => Promise<void>;
  getFileInfo: (
    uri: string
  ) => Promise<{ exists: boolean; sizeBytes: number | null }>;
  readBytes: (uri: string, maxBytes?: number) => Promise<Uint8Array>;
  copyFileUri: (sourceFileUri: string, targetFileUri: string) => Promise<void>;
  copyContentUri?: (contentUri: string, targetFileUri: string) => Promise<void>;
  fetchBytes?: (uri: string) => Promise<Uint8Array>;
  writeBytes: (targetFileUri: string, bytes: Uint8Array) => Promise<void>;
  deleteFile: (targetFileUri: string) => Promise<void>;
}

export interface DocumentImportInput {
  sourceUri: string;
  displayName: string;
  mimeType?: string | null;
  reportedSizeBytes?: number | null;
  targetDirUri: string;
  targetFileNameWithoutExt: string;
}

export interface DocumentImportResult {
  targetUri: string;
  normalizedMime: string;
  sizeBytes: number;
  ext: string;
}

function getSafeExtension(name: string, normalizedMime: string): string {
  const parts = name.trim().toLowerCase().split('.');
  const rawExt = parts.length > 1 ? parts[parts.length - 1] : '';
  if (rawExt === 'pdf' && normalizedMime === 'application/pdf') return 'pdf';
  if (rawExt === 'png' && normalizedMime === 'image/png') return 'png';
  if (
    (rawExt === 'jpg' || rawExt === 'jpeg') &&
    normalizedMime === 'image/jpeg'
  ) {
    return rawExt;
  }
  if (normalizedMime === 'application/pdf') return 'pdf';
  if (normalizedMime === 'image/png') return 'png';
  return 'jpg';
}

export async function importDocumentFile(
  input: DocumentImportInput,
  fs: DocumentImportFsAdapter
): Promise<DocumentImportResult> {
  const scheme = detectUriScheme(input.sourceUri);
  logDocumentImportStage({
    stage: 'start',
    uriScheme: scheme,
    mimeType: input.mimeType ?? null,
    sizeBytes: input.reportedSizeBytes ?? null,
  });

  let cachedBytes: Uint8Array | null = null;
  let headerBytes: Uint8Array | null = null;
  let resolvedSize: number | null =
    typeof input.reportedSizeBytes === 'number' && input.reportedSizeBytes > 0
      ? input.reportedSizeBytes
      : null;

  // Step 1: Read accessible source metadata and header bytes WITHOUT calling File.copy on content://
  try {
    if (scheme === 'content') {
      // Try reading directly first (some content URIs support read), else fetchBytes
      try {
        const info = await awaitSafely(fs.getFileInfo(input.sourceUri));
        if (info.exists && typeof info.sizeBytes === 'number' && info.sizeBytes > 0) {
          resolvedSize = info.sizeBytes;
        }
        headerBytes = await awaitSafely(fs.readBytes(input.sourceUri, 16));
      } catch (readErr) {
        if (fs.fetchBytes) {
          cachedBytes = await awaitSafely(fs.fetchBytes(input.sourceUri));
          resolvedSize = cachedBytes.byteLength;
          headerBytes = cachedBytes.slice(0, 16);
        } else {
          throw readErr;
        }
      }
    } else {
      const info = await awaitSafely(fs.getFileInfo(input.sourceUri));
      if (!info.exists) {
        throw new DocumentImportError('file_not_found');
      }
      if (typeof info.sizeBytes === 'number') {
        resolvedSize = info.sizeBytes;
      }
      if (resolvedSize === null || resolvedSize > 0) {
        try {
          headerBytes = await awaitSafely(fs.readBytes(input.sourceUri, 16));
          if (resolvedSize === null && headerBytes.byteLength > 0) {
            const full = await awaitSafely(fs.readBytes(input.sourceUri));
            cachedBytes = full;
            resolvedSize = full.byteLength;
          }
        } catch (readErr) {
          if (fs.fetchBytes) {
            cachedBytes = await awaitSafely(fs.fetchBytes(input.sourceUri));
            resolvedSize = cachedBytes.byteLength;
            headerBytes = cachedBytes.slice(0, 16);
          } else {
            throw readErr;
          }
        }
      }
    }
  } catch (err) {
    const code = classifyDocumentImportError(err, 'file_read_failed');
    logDocumentImportStage({
      stage: 'read_failed',
      uriScheme: scheme,
      mimeType: input.mimeType ?? null,
      sizeBytes: resolvedSize,
      errorCode: code,
    });
    throw new DocumentImportError(code);
  }

  // Step 2: Validate format, size, and magic signature
  const validation = validateDocumentCandidate({
    name: input.displayName,
    mimeType: input.mimeType,
    sizeBytes: resolvedSize,
    headerBytes,
  });

  if (!validation.valid || !validation.normalizedMime) {
    const code = classifyDocumentImportError(
      validation.errorCode ?? 'unsupported_format',
      'unsupported_format'
    );
    logDocumentImportStage({
      stage: 'validation_failed',
      uriScheme: scheme,
      mimeType: input.mimeType ?? null,
      sizeBytes: resolvedSize,
      errorCode: code,
    });
    throw new DocumentImportError(code);
  }

  const ext = getSafeExtension(input.displayName, validation.normalizedMime);
  const cleanDir = input.targetDirUri.replace(/\/+$/, '');
  const targetUri = `${cleanDir}/${input.targetFileNameWithoutExt}.${ext}`;

  // Step 3: Ensure destination directory exists
  try {
    await awaitSafely(fs.ensureDir(cleanDir));
  } catch (err) {
    const code = classifyDocumentImportError(err, 'insufficient_storage');
    logDocumentImportStage({
      stage: 'ensure_dir_failed',
      uriScheme: scheme,
      mimeType: validation.normalizedMime,
      sizeBytes: resolvedSize,
      errorCode: code,
    });
    throw new DocumentImportError(code);
  }

  // Step 4: Guard against copying onto the same file
  if (isSameFileUri(input.sourceUri, targetUri)) {
    const info = await awaitSafely(fs.getFileInfo(targetUri));
    const finalSize = info.sizeBytes ?? resolvedSize ?? 0;
    logDocumentImportStage({
      stage: 'same_source_verified',
      uriScheme: scheme,
      mimeType: validation.normalizedMime,
      sizeBytes: finalSize,
    });
    return {
      targetUri,
      normalizedMime: validation.normalizedMime,
      sizeBytes: finalSize,
      ext,
    };
  }

  // Step 5: Persist to app-private directory safely
  try {
    if (cachedBytes) {
      await awaitSafely(fs.writeBytes(targetUri, cachedBytes));
    } else if (scheme === 'content') {
      if (fs.copyContentUri) {
        try {
          await awaitSafely(fs.copyContentUri(input.sourceUri, targetUri));
        } catch (copyErr) {
          if (fs.fetchBytes) {
            const bytes = await awaitSafely(fs.fetchBytes(input.sourceUri));
            await awaitSafely(fs.writeBytes(targetUri, bytes));
          } else {
            throw copyErr;
          }
        }
      } else if (fs.fetchBytes) {
        const bytes = await awaitSafely(fs.fetchBytes(input.sourceUri));
        await awaitSafely(fs.writeBytes(targetUri, bytes));
      } else {
        const bytes = await awaitSafely(fs.readBytes(input.sourceUri));
        await awaitSafely(fs.writeBytes(targetUri, bytes));
      }
    } else {
      // file:// URI
      try {
        await awaitSafely(fs.copyFileUri(input.sourceUri, targetUri));
      } catch (copyErr) {
        // Fallback: read bytes + writeBytes
        try {
          const bytes = await awaitSafely(fs.readBytes(input.sourceUri));
          await awaitSafely(fs.writeBytes(targetUri, bytes));
        } catch {
          throw copyErr;
        }
      }
    }
  } catch (err) {
    try {
      await awaitSafely(fs.deleteFile(targetUri));
    } catch {
      // Best-effort cleanup of partial file
    }
    const code = classifyDocumentImportError(err, 'file_copy_failed');
    logDocumentImportStage({
      stage: 'copy_failed',
      uriScheme: scheme,
      mimeType: validation.normalizedMime,
      sizeBytes: resolvedSize,
      errorCode: code,
    });
    throw new DocumentImportError(code);
  }

  // Step 6: Verify destination exists, is non-empty, and readable
  try {
    const destInfo = await awaitSafely(fs.getFileInfo(targetUri));
    if (!destInfo.exists || !destInfo.sizeBytes || destInfo.sizeBytes <= 0) {
      await awaitSafely(fs.deleteFile(targetUri));
      throw new DocumentImportError('file_copy_failed');
    }
    logDocumentImportStage({
      stage: 'success',
      uriScheme: scheme,
      mimeType: validation.normalizedMime,
      sizeBytes: destInfo.sizeBytes,
    });
    return {
      targetUri,
      normalizedMime: validation.normalizedMime,
      sizeBytes: destInfo.sizeBytes,
      ext,
    };
  } catch (err) {
    const code = classifyDocumentImportError(err, 'file_copy_failed');
    logDocumentImportStage({
      stage: 'verify_failed',
      uriScheme: scheme,
      mimeType: validation.normalizedMime,
      sizeBytes: resolvedSize,
      errorCode: code,
    });
    throw new DocumentImportError(code);
  }
}
