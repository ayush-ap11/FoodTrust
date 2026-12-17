import type { SupabaseClient } from '@supabase/supabase-js';
import { File } from 'expo-file-system';
import { isDevDocumentSyncEnabled } from '../../config/environment';
import type { StoredDocumentMeta } from '../../types/registration';
import { getSupabaseClient } from './client';
import { getOwnerDocumentSyncState } from './documentUploadSync';
import type { ProfileSyncStorageAdapter } from './profileSyncQueue';

export const SIGNED_PREVIEW_URL_TTL_SECONDS = 60;

export interface DocumentPreviewUriResult {
  source: 'local' | 'signed_cloud' | 'unavailable';
  uri: string | null;
}

export interface DocumentPreviewDependencies {
  client?: SupabaseClient | null;
  isEnabled?: () => boolean;
  storage?: ProfileSyncStorageAdapter;
  localFileExists?: (fileUri: string) => boolean;
}

function defaultLocalFileExists(fileUri: string): boolean {
  try {
    return new File(fileUri).exists;
  } catch {
    return false;
  }
}

/**
 * Resolves a preview URI for a document:
 * 1. Prefers local app-private file if present (works offline).
 * 2. Falls back to a short-lived (60s) signed URL from private Supabase Storage
 *    without persisting or logging the signed URL.
 */
export async function resolveDocumentPreviewUri(
  doc: StoredDocumentMeta,
  deps: DocumentPreviewDependencies = {}
): Promise<DocumentPreviewUriResult> {
  const existsFn = deps.localFileExists ?? defaultLocalFileExists;
  if (doc.fileUri && existsFn(doc.fileUri)) {
    return { source: 'local', uri: doc.fileUri };
  }

  const enabled = deps.isEnabled ? deps.isEnabled() : isDevDocumentSyncEnabled();
  if (!enabled) {
    return { source: 'unavailable', uri: null };
  }

  const client = deps.client !== undefined ? deps.client : getSupabaseClient();
  if (!client) {
    return { source: 'unavailable', uri: null };
  }

  try {
    const { data: sessionData, error: sessionErr } = await client.auth.getSession();
    const ownerId = sessionData.session?.user?.id;
    if (sessionErr || !ownerId) {
      return { source: 'unavailable', uri: null };
    }

    const ownerState = await getOwnerDocumentSyncState(ownerId, {
      storage: deps.storage,
    });
    const job = ownerState.documents[doc.id];
    if (!job || job.status !== 'synced' || !job.objectPath) {
      return { source: 'unavailable', uri: null };
    }

    const signed = await client.storage
      .from(job.bucket)
      .createSignedUrl(job.objectPath, SIGNED_PREVIEW_URL_TTL_SECONDS);

    if (signed.error || !signed.data?.signedUrl) {
      return { source: 'unavailable', uri: null };
    }

    return { source: 'signed_cloud', uri: signed.data.signedUrl };
  } catch {
    return { source: 'unavailable', uri: null };
  }
}
