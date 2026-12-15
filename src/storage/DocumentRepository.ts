import type { DocumentCategory, StoredDocumentMeta } from '../types/registration';
import type { DocumentValidationResult } from '../utils/registrationValidation';

export interface SaveDocumentInput {
  profileId: string;
  businessId: string;
  category: DocumentCategory;
  sourceUri: string;
  displayName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
}

export interface DocumentRepository {
  validateDocument(input: Omit<SaveDocumentInput, 'profileId' | 'businessId' | 'category'>): Promise<DocumentValidationResult>;
  saveDocument(input: SaveDocumentInput): Promise<StoredDocumentMeta>;
  getDocument(documentId: string): Promise<StoredDocumentMeta | null>;
  replaceDocument(existingDocumentId: string, input: SaveDocumentInput): Promise<StoredDocumentMeta>;
  deleteDocument(documentId: string): Promise<void>;
  listDocuments(profileId: string, businessId?: string): Promise<StoredDocumentMeta[]>;
  checkDocumentExists(documentId: string): Promise<boolean>;
  deleteAllForProfile(profileId: string): Promise<void>;
}
