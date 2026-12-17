import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { Eye, FileText, RefreshCw, Trash2, Upload } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { documentRepository } from '@/storage/LocalDocumentRepository';
import {
  enqueueAndFlushDocumentUpload,
  getActiveSupabaseSessionUid,
  retireCloudDocument,
} from '@/lib/supabase';
import type { DocumentCategory, StoredDocumentMeta } from '@/types/registration';
import {
  classifyDocumentImportError,
  detectUriScheme,
  logDocumentImportStage,
} from '@/utils/documentImport';
import { formatFileSize } from '@/utils/registrationValidation';
import { AppText } from '../ui/AppText';
import { ConfirmationDialog } from '../ui/ConfirmationDialog';
import { ErrorMessage } from '../ui/ErrorMessage';
import { DocumentPickerSheet } from './DocumentPickerSheet';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { DocumentStatusBadge } from './DocumentStatusBadge';

export interface DocumentUploadFieldProps {
  label: string;
  category: DocumentCategory;
  profileId: string;
  businessId: string;
  documentId: string | null;
  onChangeDocumentId: (id: string | null) => void;
}

export function DocumentUploadField({
  label,
  category,
  profileId,
  businessId,
  documentId,
  onChangeDocumentId,
}: DocumentUploadFieldProps) {
  const { t, refreshDocuments } = useFoodTrust();
  const [docMeta, setDocMeta] = useState<StoredDocumentMeta | null>(null);
  const [fileMissing, setFileMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyLock = useRef(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!documentId) {
        setDocMeta(null);
        setFileMissing(false);
        return;
      }
      const meta = await documentRepository.getDocument(documentId);
      if (!active) return;
      if (!meta) {
        setDocMeta(null);
        setFileMissing(true);
        return;
      }
      const exists = await documentRepository.checkDocumentExists(documentId);
      if (!active) return;
      setDocMeta(meta);
      setFileMissing(!exists);
    }
    void load();
    return () => {
      active = false;
    };
  }, [documentId]);

  async function processCandidate(params: {
    uri: string;
    name: string;
    mimeType?: string | null;
    size?: number | null;
  }) {
    if (busyLock.current) return;
    busyLock.current = true;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        profileId,
        businessId,
        category,
        sourceUri: params.uri,
        displayName: params.name,
        mimeType: params.mimeType,
        sizeBytes: params.size,
      };
      const saved = documentId
        ? await documentRepository.replaceDocument(documentId, payload)
        : await documentRepository.saveDocument(payload);

      if (documentId) {
        void getActiveSupabaseSessionUid()
          .then((uid) => (uid ? retireCloudDocument(uid, profileId, documentId) : undefined))
          .catch(() => {});
      }
      void enqueueAndFlushDocumentUpload(saved).catch(() => {});

      setDocMeta(saved);
      setFileMissing(false);
      onChangeDocumentId(saved.id);
      await refreshDocuments();
    } catch (err) {
      const code = classifyDocumentImportError(err, 'file_copy_failed');
      logDocumentImportStage({
        stage: 'ui_process_failed',
        uriScheme: detectUriScheme(params.uri),
        mimeType: params.mimeType ?? null,
        sizeBytes: params.size ?? null,
        errorCode: code,
      });
      const errorsMap = t.registration.documents.errors;
      setError(errorsMap[code] ?? errorsMap.storage_failed);
    } finally {
      busyLock.current = false;
      setBusy(false);
    }
  }

  async function handlePickGallery() {
    if (busyLock.current) return;
    setError(null);
    try {
      if (Platform.OS === 'android') {
        await new Promise((r) => setTimeout(r, 150));
      }
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError(t.registration.documents.permissionDenied);
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.9,
        allowsMultipleSelection: false,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const name = asset.fileName ?? `image_${Date.now()}.jpg`;
      await processCandidate({
        uri: asset.uri,
        name,
        mimeType: asset.mimeType,
        size: asset.fileSize,
      });
    } catch (err) {
      const code = classifyDocumentImportError(err, 'file_read_failed');
      logDocumentImportStage({ stage: 'gallery_pick_failed', errorCode: code });
      const errorsMap = t.registration.documents.errors;
      setError(errorsMap[code] ?? errorsMap.file_read_failed);
    }
  }

  async function handlePickFiles() {
    if (busyLock.current) return;
    setError(null);
    try {
      if (Platform.OS === 'android') {
        await new Promise((r) => setTimeout(r, 150));
      }
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/jpeg', 'image/png', 'application/pdf'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      await processCandidate({
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType,
        size: asset.size,
      });
    } catch (err) {
      const code = classifyDocumentImportError(err, 'file_read_failed');
      logDocumentImportStage({ stage: 'file_pick_failed', errorCode: code });
      const errorsMap = t.registration.documents.errors;
      setError(errorsMap[code] ?? errorsMap.file_read_failed);
    }
  }

  async function handleOpenPdf() {
    if (!docMeta) return;
    setError(null);
    try {
      const file = new File(docMeta.fileUri);
      if (Platform.OS !== 'web' && (await file.canPreview())) {
        await file.preview({ title: docMeta.displayName });
        return;
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(docMeta.fileUri, {
          mimeType: docMeta.mimeType,
          dialogTitle: docMeta.displayName,
        });
        return;
      }
      setError(t.registration.documents.viewerUnavailable);
    } catch {
      setError(t.registration.documents.viewerUnavailable);
    }
  }

  async function handleConfirmDelete() {
    if (!documentId) return;
    setBusy(true);
    try {
      await documentRepository.deleteDocument(documentId);
      void getActiveSupabaseSessionUid()
        .then((uid) => (uid ? retireCloudDocument(uid, profileId, documentId) : undefined))
        .catch(() => {});
      setDocMeta(null);
      setFileMissing(false);
      onChangeDocumentId(null);
      await refreshDocuments();
    } finally {
      setBusy(false);
      setDeleteConfirmOpen(false);
    }
  }

  const isPdf = docMeta?.mimeType === 'application/pdf';

  return (
    <View style={styles.wrapper}>
      <AppText variant="label" color={Colors.textPrimary}>
        {label}
      </AppText>

      {busy ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="small" color={Colors.emerald} />
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.registration.documents.processing}
          </AppText>
        </View>
      ) : docMeta && !fileMissing ? (
        <View style={styles.docCard}>
          <View style={styles.docTop}>
            {isPdf ? (
              <View style={styles.pdfThumb}>
                <FileText size={24} color={Colors.emerald} strokeWidth={2} />
              </View>
            ) : (
              <Image
                source={{ uri: docMeta.fileUri }}
                style={styles.imgThumb}
                contentFit="cover"
              />
            )}

            <View style={styles.docInfo}>
              <AppText variant="bodyMedium" color={Colors.textPrimary} numberOfLines={1}>
                {docMeta.displayName}
              </AppText>
              <AppText variant="caption" color={Colors.textSecondary}>
                {isPdf ? 'PDF' : docMeta.mimeType.replace('image/', '').toUpperCase()} ·{' '}
                {formatFileSize(docMeta.sizeBytes)}
              </AppText>
              <DocumentStatusBadge status={docMeta.verificationStatus} />
            </View>
          </View>

          <View style={styles.docActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => (isPdf ? void handleOpenPdf() : setPreviewOpen(true))}
              style={styles.actionPill}
            >
              <Eye size={14} color={Colors.emerald} strokeWidth={2.2} />
              <AppText variant="caption" color={Colors.emerald}>
                {t.registration.documents.viewDocument}
              </AppText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => setSheetOpen(true)}
              style={styles.actionPill}
            >
              <RefreshCw size={14} color={Colors.textPrimary} strokeWidth={2.2} />
              <AppText variant="caption" color={Colors.textPrimary}>
                {t.registration.documents.replaceDocument}
              </AppText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => setDeleteConfirmOpen(true)}
              style={[styles.actionPill, styles.actionPillDanger]}
            >
              <Trash2 size={14} color={Colors.error} strokeWidth={2.2} />
              <AppText variant="caption" color={Colors.error}>
                {t.registration.documents.removeDocument}
              </AppText>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setSheetOpen(true)}
          style={({ pressed }) => [styles.uploadBox, pressed && styles.pressed]}
        >
          <View style={styles.uploadIcon}>
            <Upload size={20} color={Colors.emerald} strokeWidth={2.2} />
          </View>
          <View style={styles.uploadText}>
            <AppText variant="bodyMedium" color={Colors.emerald}>
              {t.registration.documents.addDocument}
            </AppText>
            <AppText variant="caption" color={Colors.textSecondary}>
              {t.registration.documents.supportedHint}
            </AppText>
          </View>
        </Pressable>
      )}

      {fileMissing ? <ErrorMessage message={t.registration.documents.missingFile} /> : null}
      <ErrorMessage message={error} />

      <DocumentPickerSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onPickGallery={() => void handlePickGallery()}
        onPickFiles={() => void handlePickFiles()}
      />

      <DocumentPreviewModal
        visible={previewOpen}
        document={docMeta}
        onClose={() => setPreviewOpen(false)}
        onReplace={() => setSheetOpen(true)}
        onRemove={() => setDeleteConfirmOpen(true)}
      />

      <ConfirmationDialog
        visible={deleteConfirmOpen}
        title={t.registration.documents.deleteTitle}
        message={t.registration.documents.deleteMessage}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        destructive
        loading={busy}
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xs,
  },
  uploadBox: {
    minHeight: 72,
    borderRadius: Radii.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.emerald,
    backgroundColor: Colors.softMint,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  pressed: {
    opacity: 0.85,
  },
  uploadIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadText: {
    flex: 1,
    gap: 2,
  },
  loadingCard: {
    minHeight: 64,
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  docCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: Spacing.sm + 2,
    gap: Spacing.sm,
  },
  docTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  imgThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: Colors.surfaceSubtle,
  },
  pdfThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: Colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docInfo: {
    flex: 1,
    gap: 3,
  },
  docActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.xs + 2,
  },
  actionPill: {
    minHeight: 36,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  actionPillDanger: {
    backgroundColor: Colors.errorSurface,
  },
});
