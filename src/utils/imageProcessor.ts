import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { awaitSafely } from './documentImport';
import { IMAGE_PROCESSING_CONFIG, computeTargetResize } from './imageResize';
import {
  MAX_PHOTO_UPLOAD_BYTES,
  PhotoSaveError,
  classifyPhotoSaveError,
} from './photoStorage';

export { IMAGE_PROCESSING_CONFIG, computeTargetResize };

export interface ProcessedEvidenceImages {
  mainUri: string;
  thumbnailUri: string;
  width: number;
  height: number;
  fileSize: number;
  sha256: string;
}

function bufferToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

async function readFileBytesSafe(fileUri: string): Promise<Uint8Array> {
  try {
    const file = new File(fileUri);
    const bytes = await awaitSafely(file.bytes());
    if (bytes && bytes.byteLength > 0) {
      return bytes;
    }
  } catch {
    // Fallback to fetch(uri) for Android provider / cache URIs
  }

  const res = await fetch(fileUri);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

async function getFileSizeSafe(fileUri: string): Promise<number> {
  try {
    const file = new File(fileUri);
    if (file.exists && typeof file.size === 'number' && file.size > 0) {
      return file.size;
    }
  } catch {
    // Fallback to legacy getInfoAsync
  }
  try {
    const info = await LegacyFileSystem.getInfoAsync(fileUri);
    if (info.exists && 'size' in info && typeof info.size === 'number') {
      return info.size;
    }
  } catch {
    // Ignore
  }
  return 0;
}

export async function computeFileSha256(fileUri: string): Promise<string> {
  try {
    const bytes = await readFileBytesSafe(fileUri);
    if (!bytes || bytes.byteLength <= 0) {
      throw new PhotoSaveError('invalid_image', 'sha256', 'Empty image bytes');
    }
    const digest = await Crypto.digest(
      Crypto.CryptoDigestAlgorithm.SHA256,
      new Uint8Array(bytes)
    );
    return bufferToHex(digest);
  } catch (err) {
    if (err instanceof PhotoSaveError) throw err;
    throw new PhotoSaveError(
      classifyPhotoSaveError(err, 'hash_failed'),
      'sha256',
      err instanceof Error ? err.message : String(err)
    );
  }
}

/**
 * Processes a freshly captured camera photo into:
 * 1) Orientation-corrected, aspect-preserved main JPEG (<= 1920px long edge, <= 10MB)
 * 2) Lightweight presentation thumbnail JPEG (<= 320px long edge)
 * 3) SHA-256 hash of the final main image bytes
 */
export async function processCapturedPhoto(params: {
  sourceUri: string;
  sourceWidth: number;
  sourceHeight: number;
}): Promise<ProcessedEvidenceImages> {
  if (!params.sourceUri || !params.sourceUri.trim()) {
    throw new PhotoSaveError('invalid_photo_uri', 'image_processing', 'Empty capture URI');
  }

  const attempts: { maxEdge: number; quality: number }[] = [
    {
      maxEdge: IMAGE_PROCESSING_CONFIG.mainMaxLongEdge,
      quality: IMAGE_PROCESSING_CONFIG.mainJpegQuality,
    },
    { maxEdge: 1600, quality: 0.68 },
    { maxEdge: 1280, quality: 0.56 },
  ];

  let mainSaved: { uri: string; width: number; height: number } | null = null;
  let fileSize = 0;

  try {
    for (const attempt of attempts) {
      const resize = computeTargetResize(
        params.sourceWidth,
        params.sourceHeight,
        attempt.maxEdge
      );
      const mainCtx = ImageManipulator.manipulate(params.sourceUri);
      if (resize) {
        mainCtx.resize(resize);
      }
      const mainImage = await mainCtx.renderAsync();
      const saved = await mainImage.saveAsync({
        format: SaveFormat.JPEG,
        compress: attempt.quality,
      });
      const size = await getFileSizeSafe(saved.uri);
      mainSaved = saved;
      fileSize = size;
      if (size > 0 && size <= MAX_PHOTO_UPLOAD_BYTES) {
        break;
      }
    }
  } catch (err) {
    throw new PhotoSaveError(
      classifyPhotoSaveError(err, 'image_processing_failed'),
      'image_processing',
      err instanceof Error ? err.message : String(err)
    );
  }

  if (!mainSaved || fileSize <= 0) {
    throw new PhotoSaveError(
      'image_processing_failed',
      'image_processing',
      'Processed image is empty'
    );
  }

  if (fileSize > MAX_PHOTO_UPLOAD_BYTES) {
    throw new PhotoSaveError(
      'photo_too_large',
      'image_processing',
      'Processed photo still exceeds 10MB limit'
    );
  }

  let thumbSaved: { uri: string; width: number; height: number };
  try {
    const thumbResize = computeTargetResize(
      mainSaved.width,
      mainSaved.height,
      IMAGE_PROCESSING_CONFIG.thumbnailMaxLongEdge
    );
    const thumbCtx = ImageManipulator.manipulate(mainSaved.uri);
    if (thumbResize) {
      thumbCtx.resize(thumbResize);
    }
    const thumbImage = await thumbCtx.renderAsync();
    thumbSaved = await thumbImage.saveAsync({
      format: SaveFormat.JPEG,
      compress: IMAGE_PROCESSING_CONFIG.thumbnailJpegQuality,
    });
  } catch (err) {
    throw new PhotoSaveError(
      classifyPhotoSaveError(err, 'image_processing_failed'),
      'thumbnail_processing',
      err instanceof Error ? err.message : String(err)
    );
  }

  const sha256 = await computeFileSha256(mainSaved.uri);

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.info(
      `[PhotoImport] Image processing successful (size=${fileSize}, dims=${mainSaved.width}x${mainSaved.height})`
    );
  }

  return {
    mainUri: mainSaved.uri,
    thumbnailUri: thumbSaved.uri,
    width: mainSaved.width,
    height: mainSaved.height,
    fileSize,
    sha256,
  };
}
