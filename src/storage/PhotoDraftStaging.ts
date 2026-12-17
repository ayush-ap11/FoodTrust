import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import type { CapturedLocationResult } from '../services/location/LocationService';
import type { PhotoCategoryId } from '../types/premises';
import { awaitSafely, detectUriScheme } from '../utils/documentImport';
import {
  type PhotoStorageFsAdapter,
  type StagedPhotoDraft as BaseStagedPhotoDraft,
  discardStagedPhotoDraftWithAdapter,
  logPhotoStage,
  resolveStagedPhotoDraftWithAdapter,
  stageCapturedPhotoWithAdapter,
} from '../utils/photoStorage';

export { logPhotoStage };

export interface StagedPhotoDraft extends BaseStagedPhotoDraft {
  category: PhotoCategoryId;
  location: CapturedLocationResult;
}

export function createExpoPhotoFsAdapter(): PhotoStorageFsAdapter {
  return {
    getFileInfo: async (uri: string) => {
      const scheme = detectUriScheme(uri);
      if (scheme === 'file') {
        try {
          const f = new File(uri);
          if (f.exists) {
            return { exists: true, sizeBytes: f.size ?? null };
          }
        } catch {
          // Fallback to legacy getInfoAsync
        }
      }
      const info = await LegacyFileSystem.getInfoAsync(uri);
      return {
        exists: info.exists,
        sizeBytes: 'size' in info && typeof info.size === 'number' ? info.size : null,
      };
    },
    readBytes: async (uri: string, maxBytes?: number) => {
      try {
        const f = new File(uri);
        if (typeof maxBytes === 'number') {
          const handle = f.open();
          try {
            return await awaitSafely(handle.readBytes(maxBytes) as unknown as Uint8Array);
          } finally {
            handle.close();
          }
        }
        return await awaitSafely(f.bytes());
      } catch {
        const res = await fetch(uri);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        return typeof maxBytes === 'number' ? bytes.slice(0, maxBytes) : bytes;
      }
    },
    ensureDir: async (dirUri: string) => {
      const dir = new Directory(dirUri);
      if (!dir.exists) {
        await awaitSafely(
          dir.create({ intermediates: true, idempotent: true }) as unknown as void
        );
      }
    },
    copyFile: async (sourceUri: string, targetUri: string) => {
      const scheme = detectUriScheme(sourceUri);
      if (scheme === 'content') {
        await LegacyFileSystem.copyAsync({
          from: sourceUri,
          to: targetUri,
        });
        return;
      }
      try {
        const sourceFile = new File(sourceUri);
        const targetFile = new File(targetUri);
        await awaitSafely(sourceFile.copy(targetFile) as unknown as void);
      } catch {
        await LegacyFileSystem.copyAsync({
          from: sourceUri,
          to: targetUri,
        });
      }
    },
    writeBytes: async (targetUri: string, bytes: Uint8Array) => {
      const targetFile = new File(targetUri);
      targetFile.create({ intermediates: true, overwrite: true });
      targetFile.write(bytes);
    },
    deleteFile: async (targetUri: string) => {
      const targetFile = new File(targetUri);
      if (targetFile.exists) {
        await awaitSafely(targetFile.delete() as unknown as void);
      }
    },
  };
}

export async function stageCapturedPhoto(params: {
  sourceUri: string;
  width: number;
  height: number;
  category: PhotoCategoryId;
  location: CapturedLocationResult;
  capturedAtUtc: string;
}): Promise<StagedPhotoDraft> {
  const captureId = `cap_${Crypto.randomUUID()}`;
  const operationId = captureId.slice(4, 12);
  const stagingDir = new Directory(Paths.document, 'foodtrust', 'photo-drafts');
  const stagedFile = new File(stagingDir, `${captureId}_orig.jpg`);
  const fs = createExpoPhotoFsAdapter();

  const staged = await stageCapturedPhotoWithAdapter({
    ...params,
    captureId,
    operationId,
    stagingDirUri: stagingDir.uri,
    stagedFileUri: stagedFile.uri,
    fs,
    store: AsyncStorage,
  });
  return staged as StagedPhotoDraft;
}

export async function resolveStagedPhotoDraft(
  captureId: string
): Promise<StagedPhotoDraft> {
  const draft = await resolveStagedPhotoDraftWithAdapter(
    captureId,
    createExpoPhotoFsAdapter(),
    AsyncStorage
  );
  return draft as StagedPhotoDraft;
}

export async function discardStagedPhotoDraft(captureId: string): Promise<void> {
  await discardStagedPhotoDraftWithAdapter(
    captureId,
    createExpoPhotoFsAdapter(),
    AsyncStorage
  );
}
