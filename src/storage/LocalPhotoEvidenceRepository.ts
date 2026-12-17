import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { awaitSafely, detectUriScheme } from '../utils/documentImport';
import {
  PhotoSaveError,
  type PhotoStorageFsAdapter,
  savePersistentPhotoFiles,
} from '../utils/photoStorage';
import type {
  PhotoCategoryId,
  PhotoEvidence,
  PhotoRequirementDefinition,
  PremisesAssessmentRecord,
} from '../types/premises';
import {
  IMAGE_PROCESSING_CONFIG,
  computeTargetResize,
} from '../utils/imageProcessor';
import {
  type ChecklistProgressSummary,
  getChecklistProgress,
} from '../utils/premisesChecklist';
import type { PhotoEvidenceRepository, SavePhotoInput } from './PhotoEvidenceRepository';
import { PHOTO_EVIDENCE_META_KEY, PREMISES_ASSESSMENT_KEY } from './keys';

export const PREMISES_SCHEMA_VERSION = 1;

function sanitizeSegment(segment: string): string {
  return segment.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export class LocalPhotoEvidenceRepository implements PhotoEvidenceRepository {
  private async readAllMeta(): Promise<PhotoEvidence[]> {
    try {
      const raw = await AsyncStorage.getItem(PHOTO_EVIDENCE_META_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as PhotoEvidence[]) : [];
    } catch {
      return [];
    }
  }

  private async writeAllMeta(items: PhotoEvidence[]): Promise<void> {
    try {
      await AsyncStorage.setItem(PHOTO_EVIDENCE_META_KEY, JSON.stringify(items));
    } catch (err) {
      throw new PhotoSaveError(
        'metadata_save_failed',
        'write_metadata',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  private getEvidenceDir(profileId: string, assessmentId: string): Directory {
    return new Directory(
      Paths.document,
      'foodtrust',
      'premises',
      sanitizeSegment(profileId),
      sanitizeSegment(assessmentId)
    );
  }

  private createFsAdapter(): PhotoStorageFsAdapter {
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
          sizeBytes:
            'size' in info && typeof info.size === 'number' ? info.size : null,
        };
      },
      readBytes: async (uri: string, maxBytes?: number) => {
        try {
          const f = new File(uri);
          if (typeof maxBytes === 'number') {
            const handle = f.open();
            try {
              return await awaitSafely(
                handle.readBytes(maxBytes) as unknown as Uint8Array
              );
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

  public async savePhoto(input: SavePhotoInput): Promise<PhotoEvidence> {
    const uuid = Crypto.randomUUID();
    const targetDir = this.getEvidenceDir(input.profileId, input.assessmentId);
    const targetMain = new File(targetDir, `ev_${uuid}.jpg`);
    const targetThumb = new File(targetDir, `thumb_${uuid}.jpg`);

    const fs = this.createFsAdapter();
    const { mainSizeBytes } = await savePersistentPhotoFiles({
      sourceMainUri: input.tempMainUri,
      sourceThumbUri: input.tempThumbUri,
      targetDirUri: targetDir.uri,
      targetMainUri: targetMain.uri,
      targetThumbUri: targetThumb.uri,
      fs,
    });

    const all = await this.readAllMeta();
    const isDuplicateHash = all.some(
      (p) =>
        p.assessmentId === input.assessmentId &&
        p.sha256 === input.sha256 &&
        p.requirementId !== input.requirementId
    );

    const now = new Date().toISOString();
    const record: PhotoEvidence = {
      id: `photo_${uuid}`,
      profileId: input.profileId,
      businessId: input.businessId,
      assessmentId: input.assessmentId,
      requirementId: input.requirementId,
      category: input.category,
      localFileReference: targetMain.uri,
      thumbnailReference: targetThumb.uri,
      captureSource: 'live_camera',
      capturedAtUtc: input.capturedAtUtc,
      locationCapturedAtUtc: input.location.locationCapturedAtUtc,
      latitude: input.location.latitude,
      longitude: input.location.longitude,
      accuracyMeters: input.location.accuracyMeters,
      locationStatus: input.location.locationStatus,
      locationPrecision: input.location.locationPrecision,
      locationAccuracyTier: input.location.locationAccuracyTier,
      isStaleLocation: input.location.isStaleLocation,
      width: input.width,
      height: input.height,
      fileSize: mainSizeBytes > 0 ? mainSizeBytes : input.fileSize,
      mimeType: 'image/jpeg',
      sha256: input.sha256,
      evidenceStatus: isDuplicateHash ? 'DUPLICATE_FLAGGED' : 'SAVED_LOCALLY',
      createdAt: now,
      updatedAt: now,
      schemaVersion: PREMISES_SCHEMA_VERSION,
    };

    all.push(record);
    await this.writeAllMeta(all);

    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.info('[PhotoImport] Local metadata saved');
    }

    // Clean up temporary camera cache files only after persistent copy + metadata save succeed
    for (const tempUri of [input.tempMainUri, input.tempThumbUri]) {
      if (!tempUri) continue;
      try {
        await fs.deleteFile?.(tempUri);
      } catch {
        // Ignore temp cleanup errors
      }
    }

    return record;
  }

  public async getPhoto(photoId: string): Promise<PhotoEvidence | null> {
    const all = await this.readAllMeta();
    return all.find((p) => p.id === photoId) ?? null;
  }

  public async getPhotosByAssessment(assessmentId: string): Promise<PhotoEvidence[]> {
    const all = await this.readAllMeta();
    return all.filter((p) => p.assessmentId === assessmentId);
  }

  public async getPhotosByCategory(
    assessmentId: string,
    category: PhotoCategoryId
  ): Promise<PhotoEvidence[]> {
    const all = await this.readAllMeta();
    return all.filter(
      (p) => p.assessmentId === assessmentId && p.category === category
    );
  }

  public async replacePhoto(
    existingPhotoId: string,
    input: SavePhotoInput
  ): Promise<PhotoEvidence> {
    // Save and validate the replacement BEFORE deleting the previous managed files
    const saved = await this.savePhoto(input);
    await this.deletePhoto(existingPhotoId).catch(() => {});
    return saved;
  }

  public async deletePhoto(photoId: string): Promise<void> {
    const all = await this.readAllMeta();
    const target = all.find((p) => p.id === photoId);
    if (target) {
      for (const uri of [target.localFileReference, target.thumbnailReference]) {
        try {
          const f = new File(uri);
          if (f.exists) f.delete();
        } catch {
          // Ignore missing file during delete
        }
      }
    }
    const next = all.filter((p) => p.id !== photoId);
    await this.writeAllMeta(next);
  }

  public async generateThumbnail(
    sourceUri: string,
    width: number,
    height: number
  ): Promise<string> {
    const resize = computeTargetResize(
      width,
      height,
      IMAGE_PROCESSING_CONFIG.thumbnailMaxLongEdge
    );
    const ctx = ImageManipulator.manipulate(sourceUri);
    if (resize) ctx.resize(resize);
    const img = await ctx.renderAsync();
    const saved = await img.saveAsync({
      format: SaveFormat.JPEG,
      compress: IMAGE_PROCESSING_CONFIG.thumbnailJpegQuality,
    });
    return saved.uri;
  }

  public async getCompletionProgress(
    definitions: PhotoRequirementDefinition[],
    assessment: PremisesAssessmentRecord
  ): Promise<ChecklistProgressSummary> {
    const photos = await this.getPhotosByAssessment(assessment.assessmentId);
    return getChecklistProgress(definitions, assessment.requirements, photos);
  }

  public async checkFileExists(photoId: string): Promise<boolean> {
    const meta = await this.getPhoto(photoId);
    if (!meta) return false;
    try {
      const f = new File(meta.localFileReference);
      return f.exists && (f.size ?? 0) > 0;
    } catch {
      return false;
    }
  }

  public async deleteAssessmentEvidence(assessmentId: string): Promise<void> {
    const all = await this.readAllMeta();
    const toDelete = all.filter((p) => p.assessmentId === assessmentId);
    for (const item of toDelete) {
      for (const uri of [item.localFileReference, item.thumbnailReference]) {
        try {
          const f = new File(uri);
          if (f.exists) f.delete();
        } catch {
          // Ignore
        }
      }
    }
    const remaining = all.filter((p) => p.assessmentId !== assessmentId);
    await this.writeAllMeta(remaining);
  }

  public async deleteAllForProfile(profileId: string): Promise<void> {
    const all = await this.readAllMeta();
    const toDelete = all.filter((p) => p.profileId === profileId);
    for (const item of toDelete) {
      for (const uri of [item.localFileReference, item.thumbnailReference]) {
        try {
          const f = new File(uri);
          if (f.exists) f.delete();
        } catch {
          // Ignore
        }
      }
    }
    try {
      const dir = new Directory(
        Paths.document,
        'foodtrust_evidence',
        sanitizeSegment(profileId)
      );
      if (dir.exists) dir.delete();
    } catch {
      // Ignore
    }
    const remaining = all.filter((p) => p.profileId !== profileId);
    await this.writeAllMeta(remaining);
  }
}

export class LocalPremisesAssessmentRepository {
  public async getAssessment(
    profileId: string
  ): Promise<PremisesAssessmentRecord | null> {
    try {
      const raw = await AsyncStorage.getItem(PREMISES_ASSESSMENT_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      const map =
        parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
      const item = map[profileId];
      if (!item || typeof item !== 'object') return null;
      return item as PremisesAssessmentRecord;
    } catch {
      return null;
    }
  }

  public async saveAssessment(
    record: PremisesAssessmentRecord
  ): Promise<PremisesAssessmentRecord> {
    let map: Record<string, PremisesAssessmentRecord> = {};
    try {
      const raw = await AsyncStorage.getItem(PREMISES_ASSESSMENT_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          map = parsed as Record<string, PremisesAssessmentRecord>;
        }
      }
    } catch {
      map = {};
    }

    const updated: PremisesAssessmentRecord = {
      ...record,
      schemaVersion: PREMISES_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    map[record.profileId] = updated;
    await AsyncStorage.setItem(PREMISES_ASSESSMENT_KEY, JSON.stringify(map));
    return updated;
  }

  public async deleteAssessment(profileId: string): Promise<void> {
    try {
      const raw = await AsyncStorage.getItem(PREMISES_ASSESSMENT_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      const map = parsed as Record<string, PremisesAssessmentRecord>;
      delete map[profileId];
      await AsyncStorage.setItem(PREMISES_ASSESSMENT_KEY, JSON.stringify(map));
    } catch {
      // Ignore
    }
  }
}

export function createEmptyPremisesAssessment(
  profileId: string,
  businessId: string
): PremisesAssessmentRecord {
  const now = new Date().toISOString();
  return {
    schemaVersion: PREMISES_SCHEMA_VERSION,
    assessmentId: `assess_${Crypto.randomUUID()}`,
    profileId,
    businessId,
    overallStatus: 'IN_PROGRESS',
    requirements: {},
    lastStep: 'premises-introduction',
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  };
}

export const photoEvidenceRepository = new LocalPhotoEvidenceRepository();
export const premisesAssessmentRepository = new LocalPremisesAssessmentRepository();
