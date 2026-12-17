import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import type { StoredDocumentMeta } from '../types/registration';
import {
  awaitSafely,
  classifyDocumentImportError,
  detectUriScheme,
  type DocumentImportFsAdapter,
  importDocumentFile,
} from '../utils/documentImport';
import {
  type DocumentValidationResult,
  validateDocumentCandidate,
} from '../utils/registrationValidation';
import type { DocumentRepository, SaveDocumentInput } from './DocumentRepository';
import { DOCUMENTS_META_STORAGE_KEY } from './keys';

function sanitizeSegment(segment: string): string {
  return segment.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function generateDocId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `doc_${Date.now()}_${rand}`;
}

export class LocalDocumentRepository implements DocumentRepository {
  private async readAllMeta(): Promise<StoredDocumentMeta[]> {
    try {
      const raw = await AsyncStorage.getItem(DOCUMENTS_META_STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredDocumentMeta[]) : [];
    } catch {
      return [];
    }
  }

  private async writeAllMeta(items: StoredDocumentMeta[]): Promise<void> {
    await AsyncStorage.setItem(DOCUMENTS_META_STORAGE_KEY, JSON.stringify(items));
  }

  private getProfileDocsDir(profileId: string): Directory {
    const dir = new Directory(Paths.document, 'foodtrust_docs', sanitizeSegment(profileId));
    if (!dir.exists) {
      dir.create({ intermediates: true, idempotent: true });
    }
    return dir;
  }

  private createFsAdapter(): DocumentImportFsAdapter {
    return {
      ensureDir: async (dirUri: string) => {
        const dir = new Directory(dirUri);
        if (!dir.exists) {
          await awaitSafely(
            dir.create({ intermediates: true, idempotent: true }) as unknown as void
          );
        }
      },
      getFileInfo: async (uri: string) => {
        const scheme = detectUriScheme(uri);
        if (scheme === 'file') {
          const f = new File(uri);
          if (f.exists) {
            return { exists: true, sizeBytes: f.size ?? null };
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
      },
      copyFileUri: async (sourceFileUri: string, targetFileUri: string) => {
        // NEVER invoke File.copy on content:// URIs; only file:// URIs reach here.
        const sourceFile = new File(sourceFileUri);
        const targetFile = new File(targetFileUri);
        await awaitSafely(sourceFile.copy(targetFile) as unknown as void);
      },
      copyContentUri: async (contentUri: string, targetFileUri: string) => {
        await LegacyFileSystem.copyAsync({
          from: contentUri,
          to: targetFileUri,
        });
      },
      fetchBytes: async (uri: string) => {
        const res = await fetch(uri);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const buf = await res.arrayBuffer();
        return new Uint8Array(buf);
      },
      writeBytes: async (targetFileUri: string, bytes: Uint8Array) => {
        const targetFile = new File(targetFileUri);
        targetFile.create({ intermediates: true, overwrite: true });
        targetFile.write(bytes);
      },
      deleteFile: async (targetFileUri: string) => {
        const targetFile = new File(targetFileUri);
        if (targetFile.exists) {
          await awaitSafely(targetFile.delete() as unknown as void);
        }
      },
    };
  }

  public async validateDocument(
    input: Omit<SaveDocumentInput, 'profileId' | 'businessId' | 'category'>
  ): Promise<DocumentValidationResult> {
    const fs = this.createFsAdapter();
    let sizeBytes = input.sizeBytes ?? 0;
    let headerBytes: Uint8Array | null = null;

    try {
      const info = await fs.getFileInfo(input.sourceUri);
      if (info.exists && typeof info.sizeBytes === 'number' && info.sizeBytes > 0) {
        sizeBytes = input.sizeBytes ?? info.sizeBytes;
      }
      headerBytes = await fs.readBytes(input.sourceUri, 16);
    } catch (err) {
      if (fs.fetchBytes) {
        try {
          const bytes = await fs.fetchBytes(input.sourceUri);
          sizeBytes = input.sizeBytes ?? bytes.byteLength;
          headerBytes = bytes.slice(0, 16);
        } catch (fetchErr) {
          throw new Error(classifyDocumentImportError(fetchErr, 'file_read_failed'));
        }
      } else {
        throw new Error(classifyDocumentImportError(err, 'file_read_failed'));
      }
    }

    return validateDocumentCandidate({
      name: input.displayName,
      mimeType: input.mimeType,
      sizeBytes,
      headerBytes,
    });
  }

  public async saveDocument(input: SaveDocumentInput): Promise<StoredDocumentMeta> {
    const id = generateDocId();
    const targetDir = this.getProfileDocsDir(input.profileId);
    const fs = this.createFsAdapter();

    const imported = await importDocumentFile(
      {
        sourceUri: input.sourceUri,
        displayName: input.displayName,
        mimeType: input.mimeType,
        reportedSizeBytes: input.sizeBytes,
        targetDirUri: targetDir.uri,
        targetFileNameWithoutExt: id,
      },
      fs
    );

    const now = new Date().toISOString();
    const meta: StoredDocumentMeta = {
      id,
      profileId: input.profileId,
      businessId: input.businessId,
      category: input.category,
      displayName: input.displayName,
      fileUri: imported.targetUri,
      mimeType: imported.normalizedMime,
      sizeBytes: imported.sizeBytes,
      createdAt: now,
      updatedAt: now,
      verificationStatus: 'SAVED_LOCALLY',
    };

    const all = await this.readAllMeta();
    all.push(meta);
    await this.writeAllMeta(all);
    return meta;
  }

  public async getDocument(documentId: string): Promise<StoredDocumentMeta | null> {
    const all = await this.readAllMeta();
    return all.find((d) => d.id === documentId) ?? null;
  }

  public async replaceDocument(
    existingDocumentId: string,
    input: SaveDocumentInput
  ): Promise<StoredDocumentMeta> {
    // Validate and persist the new file BEFORE removing the existing one
    const savedNew = await this.saveDocument(input);
    await this.deleteDocument(existingDocumentId).catch(() => {});
    return savedNew;
  }

  public async deleteDocument(documentId: string): Promise<void> {
    const all = await this.readAllMeta();
    const target = all.find((d) => d.id === documentId);
    if (target) {
      try {
        const file = new File(target.fileUri);
        if (file.exists) {
          file.delete();
        }
      } catch {
        // Ignore missing physical file during cleanup
      }
    }
    const next = all.filter((d) => d.id !== documentId);
    await this.writeAllMeta(next);
  }

  public async listDocuments(
    profileId: string,
    businessId?: string
  ): Promise<StoredDocumentMeta[]> {
    const all = await this.readAllMeta();
    return all.filter(
      (d) =>
        d.profileId === profileId &&
        (businessId === undefined || d.businessId === businessId)
    );
  }

  public async checkDocumentExists(documentId: string): Promise<boolean> {
    const meta = await this.getDocument(documentId);
    if (!meta) return false;
    try {
      const file = new File(meta.fileUri);
      return file.exists;
    } catch {
      return false;
    }
  }

  public async deleteAllForProfile(profileId: string): Promise<void> {
    const all = await this.readAllMeta();
    const toDelete = all.filter((d) => d.profileId === profileId);
    for (const item of toDelete) {
      try {
        const file = new File(item.fileUri);
        if (file.exists) file.delete();
      } catch {
        // Ignore individual file errors
      }
    }
    try {
      const dir = new Directory(Paths.document, 'foodtrust_docs', sanitizeSegment(profileId));
      if (dir.exists) {
        dir.delete();
      }
    } catch {
      // Ignore directory cleanup errors
    }
    const remaining = all.filter((d) => d.profileId !== profileId);
    await this.writeAllMeta(remaining);
  }
}

export const documentRepository = new LocalDocumentRepository();
