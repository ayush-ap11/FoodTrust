import * as Crypto from 'expo-crypto';
import { Directory, File as ExpoFile, Paths } from 'expo-file-system';
import * as FileSystemLegacy from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { CERTIFICATE_CONFIG } from './certificateConfig';
import { sanitizeCertificateFilename } from './certificateMapper';
import type { CertificatePdfValidationResult } from './certificateTypes';

function getOwnerCertDirectory(ownerId: string): Directory {
  const safeOwner = (ownerId || 'local_owner').replace(/[^a-zA-Z0-9_-]/g, '_');
  return new Directory(Paths.document, 'foodtrust-certificates', safeOwner);
}

export function buildCachedCertificateUri(
  ownerId: string,
  certificateNumber: string
): string {
  const dir = getOwnerCertDirectory(ownerId);
  const fileName = sanitizeCertificateFilename(certificateNumber);
  return new ExpoFile(dir, fileName).uri;
}

export function validatePdfHeaderBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  // "%PDF-" in ASCII: 0x25 0x50 0x44 0x46 0x2D
  return (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export async function validateCachedPdfFile(
  fileUri: string,
  expectedPages = 1
): Promise<CertificatePdfValidationResult> {
  try {
    const file = new ExpoFile(fileUri);
    if (!file.exists) {
      return {
        valid: false,
        fileUri: null,
        sizeBytes: 0,
        numberOfPages: 0,
        sha256: null,
        errorCode: 'FILE_MISSING',
      };
    }

    const bytes = await file.bytes();
    if (bytes.length === 0) {
      return {
        valid: false,
        fileUri: null,
        sizeBytes: 0,
        numberOfPages: 0,
        sha256: null,
        errorCode: 'EMPTY_FILE',
      };
    }

    if (bytes.length > CERTIFICATE_CONFIG.maxPdfSizeBytes || !validatePdfHeaderBytes(bytes)) {
      return {
        valid: false,
        fileUri: null,
        sizeBytes: bytes.length,
        numberOfPages: 0,
        sha256: null,
        errorCode: 'INVALID_PDF_HEADER',
      };
    }

    if (expectedPages !== 1) {
      return {
        valid: false,
        fileUri: null,
        sizeBytes: bytes.length,
        numberOfPages: expectedPages,
        sha256: null,
        errorCode: 'INVALID_PAGE_COUNT',
      };
    }

    const base64 = await file.base64();
    const sha256 = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      base64
    );

    return {
      valid: true,
      fileUri: file.uri,
      sizeBytes: bytes.length,
      numberOfPages: expectedPages,
      sha256,
    };
  } catch {
    return {
      valid: false,
      fileUri: null,
      sizeBytes: 0,
      numberOfPages: 0,
      sha256: null,
      errorCode: 'GENERATION_FAILED',
    };
  }
}

export async function persistGeneratedPdfToOwnerCache(params: {
  sourceTempUri: string;
  ownerId: string;
  certificateNumber: string;
  numberOfPages?: number;
}): Promise<CertificatePdfValidationResult> {
  const dir = getOwnerCertDirectory(params.ownerId);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }

  const destFile = new ExpoFile(dir, sanitizeCertificateFilename(params.certificateNumber));
  const srcFile = new ExpoFile(params.sourceTempUri);
  const bytes = await srcFile.bytes();
  if (bytes.length === 0) {
    return {
      valid: false,
      fileUri: null,
      sizeBytes: 0,
      numberOfPages: 0,
      sha256: null,
      errorCode: 'EMPTY_FILE',
    };
  }

  destFile.create({ intermediates: true, overwrite: true });
  destFile.write(bytes);

  return validateCachedPdfFile(destFile.uri, params.numberOfPages ?? 1);
}

export async function cleanupOwnerCertificateCache(ownerId: string): Promise<void> {
  try {
    const dir = getOwnerCertDirectory(ownerId);
    if (dir.exists) {
      dir.delete();
    }
  } catch {
    // Non-fatal cache cleanup
  }
}

export interface DownloadPdfOutcome {
  status: 'saved' | 'cancelled' | 'unavailable' | 'failed';
  savedUri?: string;
  errorCode?: string;
}

/**
 * Downloads the validated PDF to user-accessible storage:
 * - Android: StorageAccessFramework directory picker (no broad storage permission)
 * - iOS: Native Save to Files / Share sheet
 */
export async function downloadCertificatePdf(params: {
  localPdfUri: string;
  certificateNumber: string;
}): Promise<DownloadPdfOutcome> {
  const validation = await validateCachedPdfFile(params.localPdfUri, 1);
  if (!validation.valid) {
    return { status: 'failed', errorCode: validation.errorCode ?? 'FILE_MISSING' };
  }

  const fileName = sanitizeCertificateFilename(params.certificateNumber);

  if (Platform.OS === 'android') {
    try {
      const perms =
        await FileSystemLegacy.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!perms.granted || !perms.directoryUri) {
        return { status: 'cancelled' };
      }

      const file = new ExpoFile(params.localPdfUri);
      const base64 = await file.base64();
      const targetUri = await FileSystemLegacy.StorageAccessFramework.createFileAsync(
        perms.directoryUri,
        fileName.replace(/\.pdf$/i, ''),
        'application/pdf'
      );
      await FileSystemLegacy.writeAsStringAsync(targetUri, base64, {
        encoding: FileSystemLegacy.EncodingType.Base64,
      });
      return { status: 'saved', savedUri: targetUri };
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'download_failed';
      if (/ENOSPC|space|storage/i.test(msg)) {
        return { status: 'failed', errorCode: 'insufficient_storage' };
      }
      return { status: 'failed', errorCode: msg };
    }
  }

  const canShare = await Sharing.isAvailableAsync().catch(() => false);
  if (!canShare) {
    return { status: 'unavailable', errorCode: 'sharing_unavailable' };
  }
  try {
    await Sharing.shareAsync(params.localPdfUri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: fileName,
    });
    return { status: 'saved', savedUri: params.localPdfUri };
  } catch {
    return { status: 'cancelled' };
  }
}
