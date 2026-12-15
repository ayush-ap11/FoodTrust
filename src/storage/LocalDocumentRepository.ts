import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import type { StoredDocumentMeta } from '../types/registration';
import {
  type DocumentValidationResult,
  getExtensionFromName,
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

  private async readHeaderBytes(sourceFile: File): Promise<Uint8Array | null> {
    try {
      const handle = sourceFile.open();
      try {
        return handle.readBytes(8);
      } finally {
        handle.close();
      }
    } catch {
      return null;
    }
  }

  public async validateDocument(
    input: Omit<SaveDocumentInput, 'profileId' | 'businessId' | 'category'>
  ): Promise<DocumentValidationResult> {
    const sourceFile = new File(input.sourceUri);
    if (!sourceFile.exists) {
      return { valid: false, errorCode: 'empty_file' };
    }

    const sizeBytes = input.sizeBytes ?? sourceFile.size ?? 0;
    const headerBytes = await this.readHeaderBytes(sourceFile);

    return validateDocumentCandidate({
      name: input.displayName,
      mimeType: input.mimeType,
      sizeBytes,
      headerBytes,
    });
  }

  public async saveDocument(input: SaveDocumentInput): Promise<StoredDocumentMeta> {
    const validation = await this.validateDocument(input);
    if (!validation.valid || !validation.normalizedMime) {
      throw new Error(validation.errorCode ?? 'unsupported_type');
    }

    const sourceFile = new File(input.sourceUri);
    const sizeBytes = input.sizeBytes ?? sourceFile.size ?? 0;
    const ext =
      getExtensionFromName(input.displayName) ||
      (validation.normalizedMime === 'application/pdf' ? 'pdf' : 'jpg');

    const id = generateDocId();
    const targetDir = this.getProfileDocsDir(input.profileId);
    const targetFile = new File(targetDir, `${id}.${ext}`);

    sourceFile.copy(targetFile);

    const now = new Date().toISOString();
    const meta: StoredDocumentMeta = {
      id,
      profileId: input.profileId,
      businessId: input.businessId,
      category: input.category,
      displayName: input.displayName,
      fileUri: targetFile.uri,
      mimeType: validation.normalizedMime,
      sizeBytes,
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
