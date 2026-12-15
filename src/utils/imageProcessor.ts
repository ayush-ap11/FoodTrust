import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { IMAGE_PROCESSING_CONFIG, computeTargetResize } from './imageResize';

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

export async function computeFileSha256(fileUri: string): Promise<string> {
  const file = new File(fileUri);
  const bytes = await file.bytes();
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
  return bufferToHex(digest);
}

/**
 * Processes a freshly captured camera photo into:
 * 1) Orientation-corrected, aspect-preserved main JPEG (<= 1920px long edge)
 * 2) Lightweight presentation thumbnail JPEG (<= 320px long edge)
 * 3) SHA-256 hash of the main image bytes
 */
export async function processCapturedPhoto(params: {
  sourceUri: string;
  sourceWidth: number;
  sourceHeight: number;
}): Promise<ProcessedEvidenceImages> {
  const mainResize = computeTargetResize(
    params.sourceWidth,
    params.sourceHeight,
    IMAGE_PROCESSING_CONFIG.mainMaxLongEdge
  );

  const mainCtx = ImageManipulator.manipulate(params.sourceUri);
  if (mainResize) {
    mainCtx.resize(mainResize);
  }
  const mainImage = await mainCtx.renderAsync();
  const mainSaved = await mainImage.saveAsync({
    format: SaveFormat.JPEG,
    compress: IMAGE_PROCESSING_CONFIG.mainJpegQuality,
  });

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
  const thumbSaved = await thumbImage.saveAsync({
    format: SaveFormat.JPEG,
    compress: IMAGE_PROCESSING_CONFIG.thumbnailJpegQuality,
  });

  const mainFile = new File(mainSaved.uri);
  const fileSize = mainFile.size ?? 0;
  const sha256 = await computeFileSha256(mainSaved.uri);

  return {
    mainUri: mainSaved.uri,
    thumbnailUri: thumbSaved.uri,
    width: mainSaved.width,
    height: mainSaved.height,
    fileSize,
    sha256,
  };
}
